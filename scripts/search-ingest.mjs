#!/usr/bin/env node
// Embeds published projects and posts into Postgres for /api/search.
//
// Reads the same /search-index.json the site serves, so semantic search
// indexes exactly what lexical search does. Idempotent: chunks are keyed by
// sha256(model | dimensions | embedded text); unchanged chunks are skipped,
// new ones embedded, and chunks that no longer exist are deleted.
//
// Run it after a deploy that changes content (it never runs inside the
// Vercel build, so a build cannot fail on the database or the gateway):
//
//   SEARCH_INGEST_DATABASE_URL=… AI_GATEWAY_API_KEY=… node scripts/search-ingest.mjs
//   node scripts/search-ingest.mjs --source http://localhost:3123/search-index.json
//   node scripts/search-ingest.mjs --dry-run      # chunk and count, no writes
//
// SEARCH_INGEST_DATABASE_URL is the owner role. It stays on the machine that
// runs this script and is never added to Vercel.

import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";

// Must match app/lib/search/semantic.ts and vector(512) in db/search-schema.sql.
const MODEL = "openai/text-embedding-3-small";
const DIMENSIONS = 512;
const GATEWAY = "https://ai-gateway.vercel.sh/v1/embeddings";
const DEFAULT_SOURCE = "https://developer.ericgitangu.com/search-index.json";
const CHUNK_WORDS = 300;
const OVERLAP_WORDS = 40;
const EMBED_BATCH = 64;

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

async function loadDocs() {
	const res = await fetch(source);
	if (!res.ok) fail(`GET ${source} answered ${res.status}`);
	const payload = await res.json();
	if (payload?.version !== 1 || !Array.isArray(payload.docs)) fail(`${source} is not a v1 search index`);
	return payload.docs.filter((d) => d.type === "project" || d.type === "post");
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
		const hash = createHash("sha256").update(`${MODEL}|${DIMENSIONS}|${embedText}`).digest("hex");
		chunks.push({ hash, type: doc.type, slug: doc.slug, title: doc.title, url: doc.url, heading, body, embedText });
	};
	add("Summary", [doc.description, doc.tags.length ? `Tags: ${doc.tags.join(", ")}` : ""].filter(Boolean).join("\n"));
	for (const section of doc.sections) {
		for (const piece of windows(section.text)) add(section.heading, piece);
	}
	return chunks;
}

async function embed(texts, token) {
	const res = await fetch(GATEWAY, {
		method: "POST",
		headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
		body: JSON.stringify({ model: MODEL, input: texts, dimensions: DIMENSIONS }),
	});
	if (!res.ok) fail(`embeddings answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
	const body = await res.json();
	const vectors = (body.data ?? []).sort((a, b) => a.index - b.index).map((d) => d.embedding);
	if (vectors.length !== texts.length || vectors.some((v) => !Array.isArray(v) || v.length !== DIMENSIONS)) {
		fail(`embeddings response did not hold ${texts.length} vectors of ${DIMENSIONS} dimensions`);
	}
	return { vectors, tokens: body.usage?.total_tokens ?? body.usage?.prompt_tokens ?? 0 };
}

async function main() {
	const docs = await loadDocs();
	const chunks = docs.flatMap(chunk);
	// Two identical chunks (e.g. a repeated boilerplate paragraph) share a hash.
	const unique = [...new Map(chunks.map((c) => [c.hash, c])).values()];
	const words = unique.reduce((n, c) => n + c.embedText.split(/\s+/).length, 0);
	process.stdout.write(
		`search-ingest: ${docs.length} documents → ${unique.length} chunks (~${Math.round(words * 1.35)} tokens if all were new) from ${source}\n`,
	);
	if (dryRun) return;

	const dbUrl = process.env.SEARCH_INGEST_DATABASE_URL?.trim();
	const token = process.env.AI_GATEWAY_API_KEY?.trim();
	if (!dbUrl) fail("SEARCH_INGEST_DATABASE_URL is not set");
	if (!token) fail("AI_GATEWAY_API_KEY is not set");
	const sql = neon(dbUrl);

	const existing = new Set((await sql`SELECT hash FROM search_chunks`).map((r) => r.hash));
	const missing = unique.filter((c) => !existing.has(c.hash));
	let tokens = 0;

	for (let i = 0; i < missing.length; i += EMBED_BATCH) {
		const batch = missing.slice(i, i + EMBED_BATCH);
		const { vectors, tokens: used } = await embed(batch.map((c) => c.embedText), token);
		tokens += used;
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
		`search-ingest: done. new=${missing.length} unchanged=${unique.length - missing.length} deleted=${deleted.length} rows=${count} tokens=${tokens}\n`,
	);
}

main().catch((err) => fail(err instanceof Error ? err.stack ?? err.message : String(err)));
