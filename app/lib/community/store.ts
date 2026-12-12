import "server-only";
import { createHash } from "node:crypto";
import { redis, redisConfigured } from "../redis";
import { fetchDevto, fetchDiscord, fetchHashnode } from "./sources";
import {
	type CommunitySnapshot,
	type DiscordStats,
	type PlatformStats,
	REACTION_KINDS,
	type ReactionCounts,
	type ReactionKind,
	type SeriesPoint,
	type Sourced,
} from "./types";

// Redis keeps three things for the community page:
//   community:snapshot  the last build, for 2 minutes (absorbs traffic spikes)
//   community:last      the last good read of each source, kept for fallback
//   community:series    a sorted set of hourly points for the engagement chart
// plus per-post visitor reactions. Every Redis call is wrapped: if Redis is
// down or unset, the page still renders from the sources, and if a source is
// down it renders from its last good read.

const K = {
	snapshot: "community:snapshot",
	last: "community:last",
	refresh: "community:refresh-lock",
	series: "community:series",
	seriesLock: "community:series-lock",
	reactions: (slug: string) => `community:react:${slug}`,
	once: (h: string) => `community:react-once:${h}`,
	burst: (h: string) => `community:react-burst:${h}`,
};

const SNAPSHOT_TTL_S = 120;
const SERIES_EVERY_S = 3600;
const SERIES_MAX_POINTS = 24 * 120; // about 120 days of hourly points

type LastGood = {
	discord?: { readAt: string; data: DiscordStats };
	devto?: { readAt: string; data: PlatformStats };
	hashnode?: { readAt: string; data: PlatformStats };
};

async function safe<T>(fn: () => Promise<T>): Promise<T | null> {
	if (!redisConfigured()) return null;
	try {
		return await fn();
	} catch (err) {
		console.error("[community] redis:", (err as Error).message);
		return null;
	}
}

function parse<T>(v: unknown): T | null {
	if (v == null) return null;
	if (typeof v === "string") {
		try {
			return JSON.parse(v) as T;
		} catch {
			return null;
		}
	}
	return v as T;
}

function pick<T>(
	result: PromiseSettledResult<T>,
	fallback: { readAt: string; data: T } | undefined,
	now: string,
	label: string,
): Sourced<T> {
	if (result.status === "fulfilled") return { status: "live", readAt: now, data: result.value };
	console.error(`[community] ${label}:`, (result.reason as Error)?.message);
	if (fallback) return { status: "cached", readAt: fallback.readAt, data: fallback.data };
	return { status: "unavailable", readAt: null, data: null };
}

function bySlug(...platforms: (PlatformStats | null)[]) {
	const out: CommunitySnapshot["bySlug"] = {};
	for (const p of platforms) {
		for (const [slug, v] of Object.entries(p?.bySlug ?? {})) {
			const row = (out[slug] ??= { reactions: 0, comments: 0 });
			row.reactions += v.reactions;
			row.comments += v.comments;
		}
	}
	return out;
}

async function build(): Promise<CommunitySnapshot> {
	const now = new Date().toISOString();
	const [discordR, devtoR, hashnodeR, lastRaw] = await Promise.all([
		Promise.allSettled([fetchDiscord()]).then((r) => r[0]),
		Promise.allSettled([fetchDevto()]).then((r) => r[0]),
		Promise.allSettled([fetchHashnode()]).then((r) => r[0]),
		safe(() => redis.get(K.last)),
	]);
	const last = parse<LastGood>(lastRaw) ?? {};

	const snapshot: CommunitySnapshot = {
		discord: pick(discordR, last.discord, now, "discord"),
		devto: pick(devtoR, last.devto, now, "devto"),
		hashnode: pick(hashnodeR, last.hashnode, now, "hashnode"),
		bySlug: {},
		builtAt: now,
	};
	snapshot.bySlug = bySlug(snapshot.devto.data, snapshot.hashnode.data);

	const nextLast: LastGood = { ...last };
	if (discordR.status === "fulfilled") nextLast.discord = { readAt: now, data: discordR.value };
	if (devtoR.status === "fulfilled") nextLast.devto = { readAt: now, data: devtoR.value };
	if (hashnodeR.status === "fulfilled") nextLast.hashnode = { readAt: now, data: hashnodeR.value };

	await safe(() =>
		redis
			.pipeline()
			.set(K.snapshot, JSON.stringify(snapshot), { ex: SNAPSHOT_TTL_S })
			.set(K.last, JSON.stringify(nextLast))
			.exec(),
	);
	await recordPoint(snapshot);
	return snapshot;
}

/** The current snapshot: Redis if fresh, else a rebuild, one rebuild at a time. */
export async function getSnapshot(): Promise<CommunitySnapshot> {
	const cached = parse<CommunitySnapshot>(await safe(() => redis.get(K.snapshot)));
	if (cached) return cached;

	// Someone else is rebuilding: serve the last good reads instead of piling on.
	const gotLock = await safe(() => redis.set(K.refresh, "1", { nx: true, ex: 15 }));
	if (gotLock === null && redisConfigured()) {
		const last = parse<LastGood>(await safe(() => redis.get(K.last)));
		if (last) {
			const asCached = <T>(s?: { readAt: string; data: T }): Sourced<T> =>
				s ? { status: "cached", readAt: s.readAt, data: s.data } : { status: "unavailable", readAt: null, data: null };
			const devto = asCached(last.devto);
			const hashnode = asCached(last.hashnode);
			return {
				discord: asCached(last.discord),
				devto,
				hashnode,
				bySlug: bySlug(devto.data, hashnode.data),
				builtAt: new Date().toISOString(),
			};
		}
	}
	return build();
}

/** Forget the cached snapshot so the next read goes back to the sources. */
export async function dropSnapshot(): Promise<void> {
	await safe(() => redis.del(K.snapshot));
}

/** Append one point to the series, at most once an hour across all instances. */
export async function recordPoint(s: CommunitySnapshot, force = false): Promise<boolean> {
	if (!force) {
		const ok = await safe(() => redis.set(K.seriesLock, "1", { nx: true, ex: SERIES_EVERY_S }));
		if (!ok) return false;
	}
	const point: SeriesPoint = {
		t: Date.now(),
		members: s.discord.data?.members ?? null,
		online: s.discord.data?.online ?? null,
		reactions: (s.devto.data?.reactions ?? 0) + (s.hashnode.data?.reactions ?? 0),
		comments: (s.devto.data?.comments ?? 0) + (s.hashnode.data?.comments ?? 0),
	};
	const done = await safe(async () => {
		await redis
			.pipeline()
			.zadd(K.series, { score: point.t, member: JSON.stringify(point) })
			.zremrangebyrank(K.series, 0, -(SERIES_MAX_POINTS + 1))
			.exec();
		return true;
	});
	return done === true;
}

/** Points from the last `days` days, oldest first. */
export async function getSeries(days = 30): Promise<SeriesPoint[]> {
	const since = Date.now() - days * 86_400_000;
	const raw = await safe(() =>
		redis.zrange(K.series, since, "+inf", { byScore: true }),
	);
	return (raw ?? [])
		.map((m) => parse<SeriesPoint>(m))
		.filter((p): p is SeriesPoint => !!p && typeof p.t === "number");
}

// ---- Visitor reactions --------------------------------------------------

const EMPTY: ReactionCounts = { fire: 0, clap: 0, brain: 0 };

function counts(h: Record<string, unknown> | null): ReactionCounts {
	const out = { ...EMPTY };
	for (const k of REACTION_KINDS) out[k] = Number(h?.[k] ?? 0) || 0;
	return out;
}

export async function getReactions(slugs: string[]): Promise<Record<string, ReactionCounts>> {
	const out: Record<string, ReactionCounts> = {};
	for (const s of slugs) out[s] = { ...EMPTY };
	if (!slugs.length) return out;
	const rows = await safe(async () => {
		const p = redis.pipeline();
		for (const s of slugs) p.hgetall(K.reactions(s));
		return p.exec<(Record<string, unknown> | null)[]>();
	});
	rows?.forEach((row, i) => {
		out[slugs[i]] = counts(row);
	});
	return out;
}

function visitorHash(parts: string[]): string {
	// Salted with a server-only value and the day, so the keys can't be
	// reversed into an address and they all expire within a day.
	const salt = (process.env.COMMUNITY_SALT ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "").trim();
	return createHash("sha256").update([salt, ...parts].join("|")).digest("hex").slice(0, 32);
}

export type ReactResult =
	| { ok: true; counts: ReactionCounts; counted: boolean }
	| { ok: false; reason: "rate_limited" | "unavailable" };

/** One reaction of each kind per post per visitor per day; 30 a minute at most. */
export async function react(slug: string, kind: ReactionKind, visitor: string): Promise<ReactResult> {
	if (!redisConfigured()) return { ok: false, reason: "unavailable" };
	const day = new Date().toISOString().slice(0, 10);
	const minute = Math.floor(Date.now() / 60_000);
	const burstKey = K.burst(visitorHash([visitor, String(minute)]));
	const onceKey = K.once(visitorHash([visitor, slug, kind, day]));
	const result = await safe(async (): Promise<ReactResult> => {
		const burst = await redis.incr(burstKey);
		if (burst === 1) await redis.expire(burstKey, 60);
		if (burst > 30) return { ok: false, reason: "rate_limited" };
		const first = await redis.set(onceKey, "1", { nx: true, ex: 86_400 });
		if (first) await redis.hincrby(K.reactions(slug), kind, 1);
		const h = await redis.hgetall<Record<string, unknown>>(K.reactions(slug));
		return { ok: true, counts: counts(h), counted: !!first };
	});
	return result ?? { ok: false, reason: "unavailable" };
}
