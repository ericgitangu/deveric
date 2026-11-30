#!/usr/bin/env node
// Runs before `next build`: puts the pinned, hash-checked embedding model in
// .search-model/<revision>/ so /api/search ships it inside its function and
// never downloads it on a request, and copies onnxruntime-web's WASM runtime
// next to it (the tracer does not see files onnxruntime loads by path; see
// BUNDLED_ORT_DIR in app/lib/search/embedder.mjs).
//
// If Hugging Face is unreachable the build still succeeds: the function then
// downloads and verifies the same model files on its first semantic query,
// and keyword search is unaffected either way.

import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import {
	BUNDLED_MODEL_DIR,
	BUNDLED_ORT_DIR,
	MODEL_KEY,
	ORT_RUNTIME_FILES,
	ensureModelFiles,
} from "../app/lib/search/embedder.mjs";

const require = createRequire(import.meta.url);

// The runtime copy needs no network, so it never depends on the download.
const ortDir = path.join(process.cwd(), BUNDLED_ORT_DIR);
await mkdir(ortDir, { recursive: true });
for (const file of ORT_RUNTIME_FILES) {
	await copyFile(require.resolve(`onnxruntime-web/${file}`), path.join(ortDir, file));
}
process.stdout.write(`fetch-search-model: onnxruntime-web WASM runtime copied to ${BUNDLED_ORT_DIR}\n`);

try {
	await ensureModelFiles(path.join(process.cwd(), BUNDLED_MODEL_DIR));
	process.stdout.write(`fetch-search-model: ${MODEL_KEY} ready in ${BUNDLED_MODEL_DIR}\n`);
} catch (err) {
	process.stderr.write(
		`fetch-search-model: WARNING ${err instanceof Error ? err.message : String(err)}; ` +
			"the function will download the model on first use instead\n",
	);
}
