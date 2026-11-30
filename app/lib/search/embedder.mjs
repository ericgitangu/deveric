// Self-hosted sentence embeddings for site search: no paid API, no card, and
// visitor queries never leave our own infrastructure.
//
// Model: BAAI bge-small-en-v1.5 (MIT), quantized ONNX export by Xenova, run
// with onnxruntime-web's WASM backend (no native binaries, so the Vercel
// function stays small) and Tokenizers.js (pure JS). Shared, unchanged, by
// app/lib/search/semantic.ts (query embeddings in /api/search) and
// scripts/search-ingest.mjs (content embeddings), so both sides of every
// comparison come from the same model, revision and pooling.
//
// Supply chain: the Hugging Face revision is pinned to a commit and every file
// is checked against a SHA-256 before use, whether it comes from the build's
// bundled copy (.search-model/, fetched by scripts/fetch-search-model.mjs) or
// from a runtime download into the OS temp dir.

import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web";

export const MODEL = {
	id: "Xenova/bge-small-en-v1.5",
	revision: "ea104dacec62c0de699686887e3f920caeb4f3e3",
	dimensions: 384,
	maxTokens: 512,
	files: {
		"onnx/model_quantized.onnx": "6c9c6101a956d62dfb5e7190c538226c0c5bb9cb27b651234b6df063ee7dbfe4",
		"tokenizer.json": "d241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66",
		"tokenizer_config.json": "9261e7d79b44c8195c1cada2b453e55b00aeb81e907a6664974b4d7776172ab3",
	},
};

/** Stable id for hashing chunks and cache keys: changes when the model does. */
export const MODEL_KEY = `${MODEL.id}@${MODEL.revision.slice(0, 12)}`;

/** BGE's documented instruction for short retrieval queries (passages get none). */
export const QUERY_INSTRUCTION = "Represent this sentence for searching relevant passages: ";

/** Directory a build bundles the model into (relative to the project root). */
export const BUNDLED_MODEL_DIR = path.join(".search-model", MODEL.revision);

/**
 * onnxruntime-web loads its WASM glue (.mjs) and binary by path at runtime,
 * which Next's tracer does not see, so the deployed function lacked them
 * (verified against a replica of `vercel build` output). The build copies
 * both next to the model, a directory that is traced, and the embedder
 * points onnxruntime at those copies.
 */
export const ORT_RUNTIME_FILES = ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"];
export const BUNDLED_ORT_DIR = path.join(BUNDLED_MODEL_DIR, "ort");

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

async function readVerified(dir, file) {
	try {
		const buf = await readFile(path.join(dir, file));
		return sha256(buf) === MODEL.files[file] ? buf : null;
	} catch {
		return null;
	}
}

/**
 * Make sure every model file exists in `dir` with the pinned hash,
 * downloading only what is missing or wrong. Throws if a download fails or
 * does not match its hash. Returns the directory.
 */
export async function ensureModelFiles(dir) {
	for (const file of Object.keys(MODEL.files)) {
		if (await readVerified(dir, file)) continue;
		const url = `https://huggingface.co/${MODEL.id}/resolve/${MODEL.revision}/${file}`;
		const res = await fetch(url);
		if (!res.ok) throw new Error(`GET ${url} answered ${res.status}`);
		const buf = Buffer.from(await res.arrayBuffer());
		if (sha256(buf) !== MODEL.files[file]) throw new Error(`${file} does not match its pinned SHA-256`);
		const target = path.join(dir, file);
		await mkdir(path.dirname(target), { recursive: true });
		const partial = `${target}.${process.pid}.partial`;
		await writeFile(partial, buf);
		await rename(partial, target);
	}
	return dir;
}

/** Bundled copy if the build shipped one, else a verified download into the temp dir. */
async function locateModel() {
	const bundled = path.join(process.cwd(), BUNDLED_MODEL_DIR);
	const complete = await Promise.all(Object.keys(MODEL.files).map((f) => readVerified(bundled, f)));
	if (complete.every(Boolean)) return bundled;
	return ensureModelFiles(path.join(tmpdir(), "search-model", MODEL.revision));
}

let embedderPromise = null;

/**
 * Loads the tokenizer and ONNX session once per process. Concurrent callers
 * share the same promise; a failed load is not cached, so the next call retries.
 * @returns {Promise<{ embed: (texts: string[], kind: "query" | "passage") => Promise<number[][]> }>}
 */
export function loadEmbedder() {
	if (!embedderPromise) {
		embedderPromise = createEmbedder().catch((err) => {
			embedderPromise = null;
			throw err;
		});
	}
	return embedderPromise;
}

async function createEmbedder() {
	const dir = await locateModel();
	const [tokenizerJson, tokenizerConfig, modelBytes] = await Promise.all([
		readFile(path.join(dir, "tokenizer.json"), "utf8").then(JSON.parse),
		readFile(path.join(dir, "tokenizer_config.json"), "utf8").then(JSON.parse),
		readFile(path.join(dir, "onnx/model_quantized.onnx")),
	]);
	const tokenizer = new Tokenizer(tokenizerJson, tokenizerConfig);
	const sepId = tokenizer.encode("").ids.at(-1);

	// One thread: no worker_threads inside a serverless function.
	ort.env.wasm.numThreads = 1;
	// Bundled copies of the WASM runtime (see BUNDLED_ORT_DIR); when absent,
	// as in local development, onnxruntime finds its own files in node_modules.
	const ortDir = path.join(process.cwd(), BUNDLED_ORT_DIR);
	const [glue, binary] = ORT_RUNTIME_FILES.map((f) => path.join(ortDir, f));
	if (existsSync(glue) && existsSync(binary)) {
		ort.env.wasm.wasmPaths = { mjs: pathToFileURL(glue).href };
		ort.env.wasm.wasmBinary = await readFile(binary);
	}
	const session = await ort.InferenceSession.create(new Uint8Array(modelBytes), {
		executionProviders: ["wasm"],
		graphOptimizationLevel: "all",
	});

	const encode = (text) => {
		const { ids } = tokenizer.encode(text);
		// The tokenizer has no truncation configured: keep [CLS] … and end with [SEP].
		return ids.length <= MODEL.maxTokens ? ids : [...ids.slice(0, MODEL.maxTokens - 1), sepId];
	};

	/** Batched forward pass; CLS pooling + L2 normalisation, as BGE specifies. */
	const embed = async (texts, kind) => {
		const prefix = kind === "query" ? QUERY_INSTRUCTION : "";
		const encoded = texts.map((t) => encode(prefix + t));
		const len = Math.max(...encoded.map((ids) => ids.length));
		const n = encoded.length;
		const ids = new BigInt64Array(n * len);
		const mask = new BigInt64Array(n * len);
		encoded.forEach((row, r) => {
			row.forEach((id, c) => {
				ids[r * len + c] = BigInt(id);
				mask[r * len + c] = 1n;
			});
		});
		const feeds = {};
		for (const name of session.inputNames) {
			if (name === "input_ids") feeds[name] = new ort.Tensor("int64", ids, [n, len]);
			else if (name === "attention_mask") feeds[name] = new ort.Tensor("int64", mask, [n, len]);
			else if (name === "token_type_ids") feeds[name] = new ort.Tensor("int64", new BigInt64Array(n * len), [n, len]);
			else throw new Error(`unexpected model input ${name}`);
		}
		const output = await session.run(feeds);
		const hidden = output[session.outputNames[0]];
		const dims = MODEL.dimensions;
		if (hidden.dims.at(-1) !== dims) throw new Error(`model returned ${hidden.dims.at(-1)} dimensions, expected ${dims}`);
		const data = hidden.data;
		return encoded.map((_, r) => {
			const start = r * len * dims; // token 0 ([CLS]) of row r
			const v = Array.from(data.subarray(start, start + dims));
			const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
			return v.map((x) => x / norm);
		});
	};

	return { embed };
}
