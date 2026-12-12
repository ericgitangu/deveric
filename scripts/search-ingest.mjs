#!/usr/bin/env node
// Embeds published projects, posts and fixed pages into Postgres for /api/search.
//
// Reads the same /search-index.json the site serves, so semantic search
// indexes exactly what lexical search does, and embeds with the same
// self-hosted model the site uses for queries (app/lib/search/embedder.mjs:
// bge-small-en-v1.5 on onnxruntime-web; free, runs on this machine).
// Idempotent: chunks are keyed by sha256(model | dimensions | embedded text);
// unchanged chunks are skipped, new ones embedded, and chunks that no longer
// exist are deleted.
//
// It runs automatically after each production deploy
// (.github/workflows/search-ingest.yml), with a non-fatal fallback in the
// Vercel build (scripts/search-ingest-build.mjs). To run it by hand:
//
//   SEARCH_INGEST_DATABASE_URL=… node scripts/search-ingest.mjs
//   node scripts/search-ingest.mjs --source http://localhost:3123/search-index.json
//   node scripts/search-ingest.mjs --dry-run      # chunk and count, no writes
//
// --source also accepts a path to a built index file.
//
// SEARCH_INGEST_DATABASE_URL: by hand, the owner role (Keychain item
// deveric-search-owner-db-url, or .env), which is never added to Vercel or
// GitHub. The automatic paths pass the search_writer role (db/search-schema.sql).

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";
import { MODEL, MODEL_KEY, loadEmbedder } from "../app/lib/search/embedder.mjs";

const DEFAULT_SOURCE = "https://developer.ericgitangu.com/search-index.json";
const CHUNK_WORDS = 300;
const OVERLAP_WORDS = 40;
const EMBED_BATCH = 16;

function arg(name) {
	const i = process.argv.indexOf(name);
	return i >= 0 ? process.argv[i + 1] : undefined;
}
const dryRun = process.argv.includes("--dry-run");
const source = arg("--source") ?? DEFAULT_SOURCE;

function fail(message) {
	process.stderr.write(`search-ingest: ${message}\n`);
	process.exit(1);
}

// How to point the script at a build of this branch when the default source
// does not serve the index yet (e.g. before the branch is deployed).
const LOCAL_HINT =
	"To ingest before deploying, build and start this branch locally:\n" +
	"  pnpm build && pnpm start -p 3127\n" +
	"then, in another terminal:\n" +
	"  pnpm search:ingest -- --source http://localhost:3127/search-index.json";

function parseIndex(payload) {
	if (payload?.version !== 1 || !Array.isArray(payload.docs)) fail(`${source} is not a v1 search index`);
	return payload.docs.filter((d) => d.type === "project" || d.type === "post" || d.type === "page");
}

async function loadDocs() {
	if (!/^https?:\/\//.test(source)) {
		try {
			return parseIndex(JSON.parse(await readFile(source, "utf8")));
		} catch (err) {
			fail(`could not read ${source}: ${err instanceof Error ? err.message : String(err)}`);
		}
	}
	let res;
	try {
		res = await fetch(source);
	} catch (err) {
		const cause = err?.cause?.code ?? err?.cause?.message ?? err?.message ?? String(err);
		fail(`could not reach ${source} (${cause}). Is the site running at that address?\n${LOCAL_HINT}`);
	}
	if (res.status === 404) {
		fail(
			`${source} answered 404: that site does not serve the search index yet. ` +
				`Deploy this branch first (the index ships with it), or ingest from a local build.\n${LOCAL_HINT}`,
		);
	}
	if (!res.ok) fail(`GET ${source} answered ${res.status} ${res.statusText}. Nothing was written.`);
	let payload;
	try {
		payload = await res.json();
	} catch {
		fail(`${source} did not return JSON. Is --source the /search-index.json URL?`);
	}
	return parseIndex(payload);
}

/** Window a long section into overlapping word ranges; short ones stay whole. */
function windows(text) {
	const words = text.split(/\s+/).filter(Boolean);
	if (words.length <= CHUNK_WORDS + OVERLAP_WORDS) return [words.join(" ")];
	const out = [];
	for (let start = 0; start < words.length; start += CHUNK_WORDS - OVERLAP_WORDS) {
		out.push(words.slice(start, start + CHUNK_WORDS).join(" "));
		if (start + CHUNK_WORDS >= words.length) break;
	}
	return out;
}

function chunk(doc) {
	const chunks = [];
	const add = (heading, body) => {
		// The title and heading travel with every chunk so a chunk read alone
		// still says what it is about.
		const embedText = `${doc.title} › ${heading ?? "Overview"}\n${body}`;
		const hash = createHash("sha256").update(`${MODEL_KEY}|${MODEL.dimensions}|${embedText}`).digest("hex");
		chunks.push({ hash, type: doc.type, slug: doc.slug, title: doc.title, url: doc.url, heading, body, embedText });
	};
	add("Summary", [doc.description, doc.tags.length ? `Tags: ${doc.tags.join(", ")}` : ""].filter(Boolean).join("\n"));
	for (const section of doc.sections) {
		for (const piece of windows(section.text)) add(section.heading, piece);
	}
	return chunks;
}

async function main() {
	const docs = await loadDocs();
	const chunks = docs.flatMap(chunk);
	// Two identical chunks (e.g. a repeated boilerplate paragraph) share a hash.
	let unique = [...new Map(chunks.map((c) => [c.hash, c])).values()];
	process.stdout.write(`search-ingest: ${docs.length} documents → ${unique.length} chunks from ${source} (model ${MODEL_KEY})\n`);
	if (dryRun) return;

	const dbUrl = process.env.SEARCH_INGEST_DATABASE_URL?.trim();
	if (!dbUrl) fail("SEARCH_INGEST_DATABASE_URL is not set");
	const sql = neon(dbUrl);

	// Fixed pages need the widened type check from db/search-schema.sql, which
	// only the owner role can apply. Until it is applied, leave pages out
	// rather than fail the whole ingest on the first page row.
	const [check] = await sql`
		SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
		WHERE conrelid = 'search_chunks'::regclass AND contype = 'c' AND conname = 'search_chunks_type_check'
	`;
	if (!check?.def?.includes("'page'")) {
		const before = unique.length;
		unique = unique.filter((c) => c.type !== "page");
		process.stdout.write(
			`search-ingest: WARNING the table does not accept pages yet; skipped ${before - unique.length} page chunks. ` +
				"Re-run db/search-schema.sql as the owner role to include them.\n",
		);
	}

	const existing = new Set((await sql`SELECT hash FROM search_chunks`).map((r) => r.hash));
	// Stale rows are deleted below, so a truncated index would empty search.
	if (unique.length === 0 || (unique.length < existing.size / 2 && !process.argv.includes("--allow-shrink"))) {
		fail(
			`the source yields ${unique.length} chunks against ${existing.size} stored. Nothing was written. ` +
				"If the content really shrank that much, re-run with --allow-shrink.",
		);
	}
	const missing = unique.filter((c) => !existing.has(c.hash));
	const { embed } = missing.length > 0 ? await loadEmbedder() : { embed: null };
	const started = performance.now();

	for (let i = 0; i < missing.length; i += EMBED_BATCH) {
		const batch = missing.slice(i, i + EMBED_BATCH);
		const vectors = await embed(batch.map((c) => c.embedText), "passage");
		if (vectors.length !== batch.length || vectors.some((v) => v.length !== MODEL.dimensions)) {
			fail(`embedder returned ${vectors.length} vectors for ${batch.length} chunks`);
		}
		const col = (key) => batch.map((c) => c[key]);
		// One round trip per batch: parallel arrays unnested into rows.
		await sql`
			INSERT INTO search_chunks (hash, type, slug, title, url, heading, body, embedding)
			SELECT u.hash, u.type, u.slug, u.title, u.url, u.heading, u.body, u.embedding::vector
			FROM unnest(
				${col("hash")}::text[], ${col("type")}::text[], ${col("slug")}::text[],
				${col("title")}::text[], ${col("url")}::text[], ${col("heading")}::text[],
				${col("body")}::text[], ${vectors.map((v) => `[${v.join(",")}]`)}::text[]
			) AS u(hash, type, slug, title, url, heading, body, embedding)
			ON CONFLICT (hash) DO NOTHING
		`;
		process.stdout.write(`search-ingest: embedded ${Math.min(i + EMBED_BATCH, missing.length)}/${missing.length}\n`);
	}

	const keep = unique.map((c) => c.hash);
	const deleted = await sql`DELETE FROM search_chunks WHERE NOT (hash = ANY(${keep}::text[])) RETURNING id`;
	const [{ count }] = await sql`SELECT count(*)::int AS count FROM search_chunks`;
	process.stdout.write(
		`search-ingest: done in ${Math.round((performance.now() - started) / 1000)}s. new=${missing.length} unchanged=${unique.length - missing.length} deleted=${deleted.length} rows=${count}\n`,
	);
}

main().catch((err) => fail(err instanceof Error ? err.stack ?? err.message : String(err)));
