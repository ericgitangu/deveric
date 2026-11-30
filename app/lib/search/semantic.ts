import { neon } from "@neondatabase/serverless";

// Server-only semantic layer: embed the query through Vercel AI Gateway, then
// rank chunks in Postgres by full-text rank and vector distance, fused with
// reciprocal rank fusion, one result per document.

export const EMBEDDING_MODEL = "openai/text-embedding-3-small";
/** Must match vector(512) in db/search-schema.sql and the ingest script. */
export const EMBEDDING_DIMENSIONS = 512;

const GATEWAY_EMBEDDINGS_URL = "https://ai-gateway.vercel.sh/v1/embeddings";
const EMBED_TIMEOUT_MS = 4000;

/**
 * Vector-only hits further than this (cosine distance, 0 = identical) are
 * dropped, so a query about nothing on the site does not return the "least
 * unrelated" pages. Starting value for text-embedding-3-small; tune it against
 * real queries once the corpus is ingested (see docs/adr/0001-site-search.md).
 */
const MAX_VECTOR_DISTANCE = 0.7;
const RRF_K = 60;
const CANDIDATES = 50;

export type SemanticConfig = { databaseUrl: string; gatewayToken: string };

/**
 * Both values present → configured. The gateway token is the API key, or on
 * Vercel the per-request OIDC token when no key is set.
 */
export function semanticConfig(oidcToken: string | null): SemanticConfig | null {
	const databaseUrl = process.env.SEARCH_DATABASE_URL?.trim();
	const gatewayToken = process.env.AI_GATEWAY_API_KEY?.trim() || oidcToken?.trim();
	if (!databaseUrl || !gatewayToken) return null;
	return { databaseUrl, gatewayToken };
}

export class SemanticError extends Error {}

export async function embedQuery(query: string, token: string): Promise<number[]> {
	const res = await fetch(GATEWAY_EMBEDDINGS_URL, {
		method: "POST",
		headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
		body: JSON.stringify({
			model: EMBEDDING_MODEL,
			input: query,
			dimensions: EMBEDDING_DIMENSIONS,
		}),
		signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
		cache: "no-store",
	});
	if (!res.ok) throw new SemanticError(`embeddings answered ${res.status}`);
	const body = (await res.json()) as { data?: { embedding?: unknown }[] };
	const vector = body.data?.[0]?.embedding;
	if (
		!Array.isArray(vector) ||
		vector.length !== EMBEDDING_DIMENSIONS ||
		!vector.every((x) => typeof x === "number")
	) {
		throw new SemanticError("embeddings response had no vector of the expected size");
	}
	return vector as number[];
}

export async function hybridSearch(
	databaseUrl: string,
	query: string,
	vector: number[],
	type: "project" | "post" | null,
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
