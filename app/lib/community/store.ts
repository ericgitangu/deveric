import "server-only";
import { createHash } from "node:crypto";
import { redis, redisConfigured } from "../redis";
import { botConfigured, createInvite, fetchActivity, fetchGuildCounts } from "./discord-bot";
import { takeBack } from "./reaction-toggle";
import { InviteGoneError, fetchDevto, fetchDiscord, fetchHashnode } from "./sources";
import {
	type CommunitySnapshot,
	type DiscordActivity,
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
	invite: "community:invite",
	inviteLock: "community:invite-lock",
	reactions: (slug: string) => `community:react:${slug}`,
	once: (h: string) => `community:react-once:${h}`,
	who: (slug: string, kind: string) => `community:react-who:${slug}:${kind}`,
	readers: (slug: string) => `community:readers:${slug}`,
	live: (slug: string) => `community:live:${slug}`,
	liveAll: "community:live:all",
	burst: (h: string) => `community:react-burst:${h}`,
};

const SNAPSHOT_TTL_S = 120;
const SERIES_EVERY_S = 3600;
const SERIES_MAX_POINTS = 24 * 120; // about 120 days of hourly points

type LastGood = {
	discord?: { readAt: string; data: DiscordStats };
	activity?: { readAt: string; data: DiscordActivity };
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

function bySlug(platforms: Record<string, PlatformStats | null>) {
	const out: CommunitySnapshot["bySlug"] = {};
	for (const [name, p] of Object.entries(platforms)) {
		for (const [slug, v] of Object.entries(p?.bySlug ?? {})) {
			const row = (out[slug] ??= { reactions: 0, comments: 0, on: [] });
			row.reactions += v.reactions;
			row.comments += v.comments;
			if (v.reactions + v.comments > 0) row.on?.push(name);
		}
	}
	return out;
}

const settled = <T>(p: Promise<T>) => Promise.allSettled([p]).then((r) => r[0]);
const SKIPPED = <T>(): PromiseSettledResult<T> => ({ status: "rejected", reason: new Error("skipped") });

/** The invite to show when the permanent one is gone: a saved one, or a new one. */
async function replacementInvite(): Promise<string | null> {
	const saved = await safe(() => redis.get<string>(K.invite));
	if (typeof saved === "string" && saved.startsWith("https://discord.gg/")) return saved;
	if (!botConfigured()) return null;
	// One attempt an hour across all instances, so a bad token can't spam Discord.
	const lock = await safe(() => redis.set(K.inviteLock, "1", { nx: true, ex: 3600 }));
	if (redisConfigured() && !lock) return null;
	try {
		const url = await createInvite();
		await safe(() => redis.set(K.invite, url));
		return url;
	} catch (err) {
		console.error("[community] invite:", (err as Error).message);
		return null;
	}
}

async function build(): Promise<CommunitySnapshot> {
	const now = new Date().toISOString();
	const bot = botConfigured();
	// Discord counts come from two places: the bot (when set up) and the
	// public invite. Either one is enough.
	const [botR, inviteR, devtoR, hashnodeR, lastRaw] = await Promise.all([
		bot ? settled(fetchGuildCounts()) : Promise.resolve(SKIPPED<Awaited<ReturnType<typeof fetchGuildCounts>>>()),
		settled(fetchDiscord()),
		settled(fetchDevto()),
		settled(fetchHashnode()),
		safe(() => redis.get(K.last)),
	]);
	const last = parse<LastGood>(lastRaw) ?? {};

	const discordR: PromiseSettledResult<DiscordStats> =
		botR.status === "fulfilled"
			? { status: "fulfilled", value: { members: botR.value.members, online: botR.value.online } }
			: inviteR;

	let activityR: PromiseSettledResult<DiscordActivity> = SKIPPED();
	if (botR.status === "fulfilled") {
		const inviteGone = inviteR.status === "rejected" && inviteR.reason instanceof InviteGoneError;
		const [act, invite] = await Promise.all([
			settled(fetchActivity(botR.value.ownerId)),
			inviteGone ? replacementInvite() : Promise.resolve(null),
		]);
		activityR =
			act.status === "fulfilled" ? { status: "fulfilled", value: { ...act.value, invite } } : act;
	}

	const snapshot: CommunitySnapshot = {
		discord: pick(discordR, last.discord, now, "discord"),
		activity: bot
			? pick(activityR, last.activity, now, "discord bot")
			: { status: "unavailable", readAt: null, data: null },
		devto: pick(devtoR, last.devto, now, "devto"),
		hashnode: pick(hashnodeR, last.hashnode, now, "hashnode"),
		bySlug: {},
		builtAt: now,
	};
	snapshot.bySlug = bySlug({ DEV: snapshot.devto.data, Hashnode: snapshot.hashnode.data });

	const nextLast: LastGood = { ...last };
	if (discordR.status === "fulfilled") nextLast.discord = { readAt: now, data: discordR.value };
	if (activityR.status === "fulfilled") nextLast.activity = { readAt: now, data: activityR.value };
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
				activity: asCached(last.activity),
				devto,
				hashnode,
				bySlug: bySlug({ DEV: devto.data, Hashnode: hashnode.data }),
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

export type ReactionsView = {
	counts: Record<string, ReactionCounts>;
	/** Which kinds this visitor has already given, per slug. */
	mine: Record<string, ReactionKind[]>;
};

export async function getReactions(slugs: string[], visitorKey?: string): Promise<ReactionsView> {
	const out: ReactionsView = { counts: {}, mine: {} };
	for (const s of slugs) {
		out.counts[s] = { ...EMPTY };
		out.mine[s] = [];
	}
	if (!slugs.length) return out;
	const who = visitorKey ? visitorHash([visitorKey]) : null;
	const rows = await safe(async () => {
		const p = redis.pipeline();
		for (const s of slugs) {
			p.hgetall(K.reactions(s));
			if (who) for (const k of REACTION_KINDS) p.sismember(K.who(s, k), who);
		}
		return p.exec<unknown[]>();
	});
	if (!rows) return out;
	const step = who ? 1 + REACTION_KINDS.length : 1;
	slugs.forEach((slug, i) => {
		const at = i * step;
		out.counts[slug] = counts(rows[at] as Record<string, unknown> | null);
		if (who) out.mine[slug] = REACTION_KINDS.filter((_, j) => Number(rows[at + 1 + j]) === 1);
	});
	return out;
}

function visitorHash(parts: string[]): string {
	// Salted with a server-only value, so a stored key can't be turned back
	// into the visitor id or a network address.
	const salt = (process.env.COMMUNITY_SALT ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "").trim();
	return createHash("sha256").update([salt, ...parts].join("|")).digest("hex").slice(0, 32);
}

export type ReactResult =
	| { ok: true; counts: ReactionCounts; counted: boolean; mine: ReactionKind[] }
	| { ok: false; reason: "rate_limited" | "unavailable" };

const BURST_LIMIT = 30;

/** Gives and take-backs share the 30-a-minute limit per network address. */
async function overLimit(address: string): Promise<boolean> {
	const minute = Math.floor(Date.now() / 60_000);
	const burstKey = K.burst(visitorHash([address, String(minute)]));
	const burst = await redis.incr(burstKey);
	if (burst === 1) await redis.expire(burstKey, 60);
	return burst > BURST_LIMIT;
}

/** The post's totals and which kinds this visitor has given, after a change. */
async function readOne(slug: string, who: string, counted: boolean): Promise<ReactResult> {
	const p = redis.pipeline();
	p.hgetall(K.reactions(slug));
	for (const k of REACTION_KINDS) p.sismember(K.who(slug, k), who);
	const [h, ...flags] = await p.exec<unknown[]>();
	return {
		ok: true,
		counts: counts(h as Record<string, unknown> | null),
		counted,
		mine: REACTION_KINDS.filter((_, j) => Number(flags[j]) === 1),
	};
}

/**
 * One reaction of each kind per post per visitor, kept until they take it
 * back. The visitor is the anonymous id in their cookie; the network address
 * is only used for the 30-a-minute limit and, for one day after this change,
 * to skip visitors who already reacted under the old once-a-day rule.
 */
export async function react(
	slug: string,
	kind: ReactionKind,
	visitorKey: string,
	address: string,
): Promise<ReactResult> {
	if (!redisConfigured()) return { ok: false, reason: "unavailable" };
	const day = new Date().toISOString().slice(0, 10);
	const legacyKey = K.once(visitorHash([address, slug, kind, day]));
	const who = visitorHash([visitorKey]);
	const result = await safe(async (): Promise<ReactResult> => {
		if (await overLimit(address)) return { ok: false, reason: "rate_limited" };
		const added = await redis.sadd(K.who(slug, kind), who);
		const legacy = added ? await redis.exists(legacyKey) : 1;
		const counted = added === 1 && legacy === 0;
		if (counted) await redis.hincrby(K.reactions(slug), kind, 1);
		return readOne(slug, who, counted);
	});
	return result ?? { ok: false, reason: "unavailable" };
}

/**
 * Takes back a reaction this visitor gave. `counted` says whether one was
 * taken back; a visitor who never gave it changes nothing.
 */
export async function unreact(
	slug: string,
	kind: ReactionKind,
	visitorKey: string,
	address: string,
): Promise<ReactResult> {
	if (!redisConfigured()) return { ok: false, reason: "unavailable" };
	const who = visitorHash([visitorKey]);
	const result = await safe(async (): Promise<ReactResult> => {
		if (await overLimit(address)) return { ok: false, reason: "rate_limited" };
		const store = {
			srem: (key: string, member: string) => redis.srem(key, member),
			hincrby: (key: string, field: string, by: number) => redis.hincrby(key, field, by),
			hset: (key: string, values: Record<string, number>) => redis.hset(key, values),
		};
		const taken = await takeBack(store, K.reactions(slug), K.who(slug, kind), kind, who);
		return readOne(slug, who, taken);
	});
	return result ?? { ok: false, reason: "unavailable" };
}

// ---- Readers ------------------------------------------------------------

/**
 * Unique readers per post, kept as a HyperLogLog: Redis stores a fixed-size
 * sketch, not the visitors, so the count can't be turned back into who read.
 * Accurate to about 1% at these sizes.
 */
// This client version has no PFADD/PFCOUNT/ZADD-with-cleanup helpers, so
// the reader scripts run as Lua: one round trip each.

/**
 * "Reading now": each open post page checks in every 30 seconds. A sorted set
 * per post (and one for the whole blog) holds the hashed visitor id scored by
 * the last check-in; anything older than LIVE_WINDOW_S drops out, and the set
 * itself expires a few minutes after the last reader leaves.
 */
export const LIVE_WINDOW_S = 70;

// KEYS: readers HLL, live set for the post, live set for the blog.
// ARGV: hashed id, now (ms), cutoff (ms). Returns {readers, reading now}.
const BEAT = `
redis.call('PFADD', KEYS[1], ARGV[1])
local r = redis.call('PFCOUNT', KEYS[1])
local l = 0
for i = 2, 3 do
	redis.call('ZADD', KEYS[i], ARGV[2], ARGV[1])
	redis.call('ZREMRANGEBYSCORE', KEYS[i], '-inf', ARGV[3])
	redis.call('EXPIRE', KEYS[i], 300)
	if i == 2 then l = redis.call('ZCARD', KEYS[i]) end
end
return {r, l}`;

// KEYS: n readers HLLs, then n live sets. ARGV[1]: cutoff (ms), ARGV[2]: "1"
// to add the blog-wide totals (union of every post's readers, and the blog's
// live set, which must be the last key). Returns a flat list.
const STATS = `
local n = tonumber(ARGV[3])
local out = {}
for i = 1, n do
	out[#out + 1] = redis.call('PFCOUNT', KEYS[i])
	out[#out + 1] = redis.call('ZCOUNT', KEYS[n + i], ARGV[1], '+inf')
end
if ARGV[2] == '1' then
	local all = {}
	for i = n * 2 + 1, #KEYS - 1 do all[#all + 1] = KEYS[i] end
	out[#out + 1] = #all > 0 and redis.call('PFCOUNT', unpack(all)) or 0
	out[#out + 1] = redis.call('ZCOUNT', KEYS[#KEYS], ARGV[1], '+inf')
end
return out`;

export type ReaderStats = { readers: number; live: number };

/** Counts this visitor as a reader of one post and checks them in as reading now. */
export async function beatReader(slug: string, visitorKey: string): Promise<ReaderStats | null> {
	return safe(async () => {
		const now = Date.now();
		const [r, l] = await redis.eval<string[], [number, number]>(
			BEAT,
			[K.readers(slug), K.live(slug), K.liveAll],
			[visitorHash(["reader", visitorKey]), String(now), String(now - LIVE_WINDOW_S * 1000)],
		);
		return { readers: Number(r) || 0, live: Number(l) || 0 };
	});
}

/**
 * Readers and reading-now for each slug. With `all` (every published slug),
 * also the blog-wide totals: distinct readers across all of them, and how many
 * people are on any post right now.
 */
export async function getReaderStats(
	slugs: string[],
	all?: string[],
): Promise<{ posts: Record<string, ReaderStats>; total: ReaderStats | null }> {
	const posts: Record<string, ReaderStats> = {};
	for (const s of slugs) posts[s] = { readers: 0, live: 0 };
	if (!(slugs.length || all)) return { posts, total: null };
	const keys = [
		...slugs.map(K.readers),
		...slugs.map(K.live),
		...(all ? [...all.map(K.readers), K.liveAll] : []),
	];
	const cutoff = String(Date.now() - LIVE_WINDOW_S * 1000);
	const rows = await safe(() =>
		redis.eval<string[], number[]>(STATS, keys, [cutoff, all ? "1" : "0", String(slugs.length)]),
	);
	if (!rows) return { posts, total: all ? { readers: 0, live: 0 } : null };
	slugs.forEach((s, i) => {
		posts[s] = { readers: Number(rows[i * 2]) || 0, live: Number(rows[i * 2 + 1]) || 0 };
	});
	const t = slugs.length * 2;
	return {
		posts,
		total: all ? { readers: Number(rows[t]) || 0, live: Number(rows[t + 1]) || 0 } : null,
	};
}
