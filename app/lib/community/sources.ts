import "server-only";
import { DISCORD_INVITE_CODE } from "../../data/community";
import type { DiscordStats, ExternalPost, PlatformStats } from "./types";

// Reads from Discord, DEV and Hashnode. Public endpoints only, no tokens.
// Each call has a hard timeout and throws on any non-200 or odd shape, so the
// store can fall back per source instead of failing the whole page.

const SITE = "https://developer.ericgitangu.com";
const DEV_USERNAME = "ericgitangu";
const HASHNODE_USERNAME = "ericgitangu";
const TIMEOUT_MS = 4000;
const TOP_N = 5;

async function getJson(url: string, init?: RequestInit): Promise<unknown> {
	const res = await fetch(url, {
		...init,
		signal: AbortSignal.timeout(TIMEOUT_MS),
		// The store caches in Redis; skip the fetch cache so a refresh is real.
		cache: "no-store",
		headers: { accept: "application/json", ...(init?.headers ?? {}) },
	});
	if (!res.ok) {
		throw Object.assign(new Error(`${new URL(url).host} answered ${res.status}`), {
			status: res.status,
		});
	}
	return res.json();
}

function num(v: unknown): number {
	return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/** "https://developer.ericgitangu.com/blog/foo" → "foo"; anything else → null. */
export function slugFromCanonical(url: unknown): string | null {
	if (typeof url !== "string" || !url.startsWith(`${SITE}/blog/`)) return null;
	const slug = url.slice(`${SITE}/blog/`.length).replace(/[/?#].*$/, "");
	return /^[a-z0-9-]+$/.test(slug) ? slug : null;
}

function summarize(posts: ExternalPost[], followers: number | null): PlatformStats {
	const top = [...posts]
		.sort((a, b) => b.comments + b.reactions - (a.comments + a.reactions))
		.slice(0, TOP_N);
	const bySlug: PlatformStats["bySlug"] = {};
	for (const p of posts) {
		if (!p.slug) continue;
		const row = (bySlug[p.slug] ??= { reactions: 0, comments: 0 });
		row.reactions += p.reactions;
		row.comments += p.comments;
	}
	return {
		posts: posts.length,
		reactions: posts.reduce((n, p) => n + p.reactions, 0),
		comments: posts.reduce((n, p) => n + p.comments, 0),
		followers,
		top,
		bySlug,
	};
}

/** Thrown when Discord says the permanent invite no longer exists. */
export class InviteGoneError extends Error {}

export async function fetchDiscord(): Promise<DiscordStats> {
	let body: Record<string, unknown>;
	try {
		body = (await getJson(
			`https://discord.com/api/v10/invites/${DISCORD_INVITE_CODE}?with_counts=true`,
		)) as Record<string, unknown>;
	} catch (err) {
		if ((err as { status?: number }).status === 404) throw new InviteGoneError("invite gone");
		throw err;
	}
	const members = body.approximate_member_count;
	const online = body.approximate_presence_count;
	if (typeof members !== "number" || typeof online !== "number") {
		throw new Error("Discord invite had no counts");
	}
	return { members, online };
}

export async function fetchDevto(): Promise<PlatformStats> {
	const body = await getJson(
		`https://dev.to/api/articles?username=${DEV_USERNAME}&per_page=100`,
	);
	if (!Array.isArray(body)) throw new Error("DEV answered with no list");
	const posts: ExternalPost[] = body.map((a: Record<string, unknown>) => ({
		title: String(a.title ?? ""),
		url: String(a.url ?? ""),
		publishedAt: String(a.published_at ?? ""),
		reactions: num(a.public_reactions_count),
		comments: num(a.comments_count),
		slug: slugFromCanonical(a.canonical_url),
	}));
	// DEV's public API has no follower count without a key.
	return summarize(posts, null);
}

const HASHNODE_QUERY = `query Community($username: String!) {
  user(username: $username) {
    followersCount
    posts(pageSize: 50, page: 1) {
      nodes { title url canonicalUrl publishedAt reactionCount responseCount }
    }
  }
}`;

export async function fetchHashnode(): Promise<PlatformStats> {
	const body = (await getJson("https://gql.hashnode.com", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({
			query: HASHNODE_QUERY,
			variables: { username: HASHNODE_USERNAME },
		}),
	})) as { data?: { user?: Record<string, any> | null }; errors?: unknown[] };
	if (body.errors?.length) throw new Error("Hashnode answered with errors");
	const user = body.data?.user;
	if (!user) throw new Error("Hashnode user not found");
	const nodes: Record<string, unknown>[] = user.posts?.nodes ?? [];
	const posts: ExternalPost[] = nodes.map((p) => ({
		title: String(p.title ?? ""),
		url: String(p.url ?? ""),
		publishedAt: String(p.publishedAt ?? ""),
		reactions: num(p.reactionCount),
		comments: num(p.responseCount),
		slug: slugFromCanonical(p.canonicalUrl),
	}));
	return summarize(posts, typeof user.followersCount === "number" ? user.followersCount : null);
}
