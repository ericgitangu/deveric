import { NextResponse, type NextRequest } from "next/server";
import { redis } from "@/lib/redis";
import {
	EMBEDDING_DIMENSIONS,
	EMBEDDING_MODEL,
	embedQuery,
	hybridSearch,
	semanticConfig,
} from "@/lib/search/semantic";
import type { SemanticResponse } from "@/lib/search/types";

// GET /api/search?q=…&type=project|post|page|all
// The semantic layer behind the client's instant lexical search. Every
// failure answers `semantic: false` so the client simply keeps its lexical
// results; this route can never make search worse than lexical-only.
export const dynamic = "force-dynamic";

const MAX_QUERY = 200;
const MIN_QUERY = 3;
const RESULT_LIMIT = 20;
const RATE_LIMIT_PER_MINUTE = 30;
const EMBEDDING_CACHE_TTL_S = 60 * 60 * 24 * 7;
const TYPES = new Set(["project", "post", "page", "all"]);

function reply(body: SemanticResponse, status = 200, cacheable = false) {
	return NextResponse.json(body, {
		status,
		headers: {
			// No stale-while-revalidate: browsers honour it too and would
			// show the previous answer after a re-ingest.
			"Cache-Control": cacheable ? "public, max-age=0, s-maxage=600, must-revalidate" : "no-store",
			"X-Robots-Tag": "noindex",
		},
	});
}

const off = (reason: Extract<SemanticResponse, { semantic: false }>["reason"]): SemanticResponse => ({
	semantic: false,
	reason,
	results: [],
});

/**
 * Fixed one-minute window per client IP. Fails open if Redis is down: the
 * cost guard is weaker for that window, but search keeps working (each
 * embedding costs ~$0.000001, and repeated queries hit the embedding cache).
 */
async function overLimit(ip: string): Promise<boolean> {
	const key = `ratelimit:search:${ip}:${Math.floor(Date.now() / 60_000)}`;
	try {
		const count = await redis.incr(key);
		if (count === 1) await redis.expire(key, 120);
		return count > RATE_LIMIT_PER_MINUTE;
	} catch {
		return false;
	}
}

async function cachedEmbedding(normalized: string, token: string): Promise<number[]> {
	const key = `search:embedding:${EMBEDDING_MODEL}:${EMBEDDING_DIMENSIONS}:${normalized}`;
	try {
		const hit = await redis.get<number[]>(key);
		if (Array.isArray(hit) && hit.length === EMBEDDING_DIMENSIONS) return hit;
	} catch {
		// Cache unavailable: embed directly.
	}
	const vector = await embedQuery(normalized, token);
	redis.set(key, vector, { ex: EMBEDDING_CACHE_TTL_S }).catch(() => undefined);
	return vector;
}

export async function GET(request: NextRequest) {
	const params = request.nextUrl.searchParams;
	const normalized = (params.get("q") ?? "").trim().replace(/\s+/g, " ").toLowerCase();
	const type = params.get("type") ?? "all";
	if (normalized.length < MIN_QUERY || normalized.length > MAX_QUERY || !TYPES.has(type)) {
		return reply(off("invalid"), 400);
	}

	const config = semanticConfig(request.headers.get("x-vercel-oidc-token"));
	if (!config) return reply(off("not_configured"));

	// Only projects and posts are embedded; fixed pages are lexical-only.
	if (type === "page") return reply({ semantic: true, results: [] }, 200, true);

	const ip = request.ip ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	if (await overLimit(ip)) return reply(off("rate_limited"), 429);

	try {
		const vector = await cachedEmbedding(normalized, config.gatewayToken);
		const results = await hybridSearch(
			config.databaseUrl,
			normalized,
			vector,
			type === "all" ? null : (type as "project" | "post"),
			RESULT_LIMIT,
		);
		return reply({ semantic: true, results }, 200, true);
	} catch (err) {
		// One structured line for the function log; the client stays lexical.
		console.error(
			JSON.stringify({
				event: "search.semantic_failed",
				message: err instanceof Error ? err.message : String(err),
			}),
		);
		return reply(off("error"), 502);
	}
}
