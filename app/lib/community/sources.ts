import "server-only";
import { DISCORD_INVITE_CODE } from "../../data/community";
import type { DiscordStats, ExternalPost, PlatformStats } from "./types";

// Reads from Discord, DEV and Hashnode. Public endpoints only, no tokens.
// Each call has a hard timeout and throws on any non-200 or odd shape, so the
// store can fall back per source instead of failing the whole page.

const SITE = "https://developer.ericgitangu.com";
const DEV_USERNAME = "ericgitangu";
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
		// A short piece of the body goes into the server log to say why.
		const hint = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 160);
		throw Object.assign(new Error(`${new URL(url).host} answered ${res.status} ${hint}`.trim()), {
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

// Hashnode made its GraphQL API a paid (Pro) feature in May 2026, so the
// page reads the publication's public RSS feed instead. The feed lists the
// posts but carries no reaction or comment counts, so those stay unknown.
const HASHNODE_FEED = "https://ericgitangu.hashnode.dev/rss.xml";
const MAX_FEED_BYTES = 2_000_000;

function feedText(block: string, tag: string): string {
	const m = block.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([\\s\\S]*?))</${tag}>`));
	const text = (m?.[1] ?? m?.[2] ?? "").trim();
	return m?.[1] != null ? text : text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
}

/** Items of an RSS 2.0 feed: title, link and date. */
export function parseFeed(xml: string): ExternalPost[] {
	return xml
		.split("<item>")
		.slice(1)
		.map((raw) => raw.split("</item>")[0])
		.map((item) => {
			const date = new Date(feedText(item, "pubDate"));
			return {
				title: feedText(item, "title"),
				url: feedText(item, "link"),
				publishedAt: Number.isNaN(date.getTime()) ? "" : date.toISOString(),
				reactions: 0,
				comments: 0,
				slug: null,
			};
		})
		.filter((p) => p.title && p.url.startsWith("https://"));
}

export async function fetchHashnode(): Promise<PlatformStats> {
	const res = await fetch(HASHNODE_FEED, {
		signal: AbortSignal.timeout(TIMEOUT_MS),
		cache: "no-store",
		headers: { accept: "application/rss+xml, application/xml;q=0.9" },
	});
	if (!res.ok) throw new Error(`Hashnode feed answered ${res.status}`);
	const xml = (await res.text()).slice(0, MAX_FEED_BYTES);
	if (!xml.includes("<rss")) throw new Error("Hashnode feed is not RSS");
	return { ...summarize(parseFeed(xml), null), countsKnown: false };
}
