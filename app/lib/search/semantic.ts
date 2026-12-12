import { neon } from "@neondatabase/serverless";
// Plain ESM shared with scripts/search-ingest.mjs, so queries and content are
// embedded by the same code, model revision and pooling.
import { MODEL, MODEL_KEY, loadEmbedder } from "./embedder.mjs";

// Server-only semantic layer: embed the query with the self-hosted model
// (embedder.mjs: bge-small-en-v1.5 on onnxruntime-web, no paid API), then
// rank chunks in Postgres by full-text rank and vector distance, fused with
// reciprocal rank fusion, one result per document.

export { MODEL_KEY };
/** Must match vector(384) in db/search-schema.sql. */
export const EMBEDDING_DIMENSIONS: number = MODEL.dimensions;

/**
 * Vector-only hits further than this (cosine distance, 0 = identical) are
 * dropped, so a query about nothing on the site does not return the "least
 * unrelated" pages. Measured 2026-11-30 over the 556 ingested chunks:
 * on-topic queries put their best document at 0.18–0.27 and plausible
 * related ones up to ~0.38; off-topic queries ("banana bread recipe",
 * "football world cup results") bottom out at 0.437+. 0.40 sits in that gap.
 * Re-measure if the model or corpus changes (docs/adr/0001-site-search.md).
 */
const MAX_VECTOR_DISTANCE = 0.4;
const RRF_K = 60;
const CANDIDATES = 50;

/** The read-only connection string, or null when semantic search is not configured. */
export function semanticDatabaseUrl(): string | null {
	return process.env.SEARCH_DATABASE_URL?.trim() || null;
}

export async function embedQuery(query: string): Promise<number[]> {
	const { embed } = await loadEmbedder();
	const [vector] = await embed([query], "query");
	if (!vector || vector.length !== EMBEDDING_DIMENSIONS) {
		throw new Error("embedder returned no vector of the expected size");
	}
	return vector;
}

export async function hybridSearch(
	databaseUrl: string,
	query: string,
	vector: number[],
	type: "project" | "post" | "page" | null,
	limit: number,
): Promise<{ id: string; score: number }[]> {
	const sql = neon(databaseUrl);
	const vec = `[${vector.join(",")}]`;
	// Every value is a bound parameter (tagged template), never spliced text.
	const rows = (await sql`
		WITH q AS (SELECT websearch_to_tsquery('english', ${query}) AS tsq),
		fts AS (
			SELECT c.id, row_number() OVER (ORDER BY ts_rank_cd(c.tsv, q.tsq) DESC) AS r
			FROM search_chunks c, q
			WHERE c.tsv @@ q.tsq AND (${type}::text IS NULL OR c.type = ${type}::text)
			ORDER BY ts_rank_cd(c.tsv, q.tsq) DESC
			LIMIT ${CANDIDATES}
		),
		vec AS (
			SELECT c.id, row_number() OVER (ORDER BY c.embedding <=> ${vec}::vector) AS r
			FROM search_chunks c
			WHERE (${type}::text IS NULL OR c.type = ${type}::text)
				AND (c.embedding <=> ${vec}::vector) < ${MAX_VECTOR_DISTANCE}
			ORDER BY c.embedding <=> ${vec}::vector
			LIMIT ${CANDIDATES}
		),
		fused AS (
			SELECT id, sum(1.0 / (${RRF_K} + r)) AS score
			FROM (SELECT id, r FROM fts UNION ALL SELECT id, r FROM vec) u
			GROUP BY id
		),
		per_doc AS (
			SELECT DISTINCT ON (c.type, c.slug) c.type, c.slug, f.score
			FROM fused f JOIN search_chunks c USING (id)
			ORDER BY c.type, c.slug, f.score DESC
		)
		SELECT type, slug, score::float8 AS score
		FROM per_doc
		ORDER BY score DESC
		LIMIT ${limit}
	`) as { type: string; slug: string; score: number }[];
	return rows.map((r) => ({ id: `${r.type}:${r.slug}`, score: Number(r.score) }));
}
