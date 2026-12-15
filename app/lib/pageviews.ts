import { redis, redisConfigured } from "./redis";

// Site-wide daily page views, kept in Redis so history outlives Vercel's
// retention (Hobby plan: 31 days). A daily cron copies Vercel Web Analytics
// numbers into one hash: field = UTC date (YYYY-MM-DD), value = page views.

/** Cache tag shared by the footer reader and the cron that invalidates it. */
export const PAGEVIEWS_TAG = "pageviews";

const KEY = "pageviews:site:daily";
const API = "https://api.vercel.com/v1/query/web-analytics/visits/aggregate";
// Non-secret identifiers; override per environment if the project moves.
const PROJECT = (process.env.ANALYTICS_PROJECT_ID ?? "deveric-io").trim();
const TEAM = (
	process.env.ANALYTICS_TEAM_ID ?? "team_TkjO2Is9t5UnpYysmXVvhgw1"
).trim();

export type DayViews = { date: string; views: number };
export type ViewHistory = {
	days: DayViews[]; // contiguous, oldest first, zero-filled
	total: number;
	since: string; // first day with recorded views
};

type VercelRow = { timestamp: string; pageviews: number };

/** Daily page views from Vercel Web Analytics. Throws on any non-2xx. */
export async function fetchVercelDaily(
	sinceISO: string,
	untilISO: string,
): Promise<DayViews[]> {
	const token = (process.env.VERCEL_ANALYTICS_TOKEN ?? "").trim();
	if (!token) throw new Error("VERCEL_ANALYTICS_TOKEN is not set");
	const qs = new URLSearchParams({
		projectId: PROJECT,
		teamId: TEAM,
		by: "day",
		since: sinceISO,
		until: untilISO,
		limit: "100",
	});
	const res = await fetch(`${API}?${qs}`, {
		headers: { Authorization: `Bearer ${token}` },
		cache: "no-store",
	});
	if (!res.ok) {
		throw new Error(`Vercel analytics ${res.status}: ${await res.text()}`);
	}
	const body = (await res.json()) as { data?: VercelRow[] };
	return (body.data ?? []).map((r) => ({
		date: r.timestamp.slice(0, 10),
		views: r.pageviews,
	}));
}

/** Upsert days. Leading zero days (before analytics had data) are skipped. */
export async function storeDays(days: DayViews[]): Promise<number> {
	const firstReal = days.findIndex((d) => d.views > 0);
	const usable = firstReal === -1 ? [] : days.slice(firstReal);
	if (usable.length === 0) return 0;
	await redis.hset(
		KEY,
		Object.fromEntries(usable.map((d) => [d.date, d.views])),
	);
	return usable.length;
}

/** Stored history, or null when Redis is unset or nothing is recorded yet. */
export async function getHistory(): Promise<ViewHistory | null> {
	if (!redisConfigured()) return null;
	const raw = (await redis.hgetall<Record<string, number>>(KEY)) ?? {};
	const dates = Object.keys(raw).sort();
	if (dates.length === 0) return null;

	const days: DayViews[] = [];
	const end = new Date(`${dates[dates.length - 1]}T00:00:00Z`);
	for (
		let t = new Date(`${dates[0]}T00:00:00Z`);
		t <= end;
		t = new Date(t.getTime() + 86_400_000)
	) {
		const date = t.toISOString().slice(0, 10);
		days.push({ date, views: Number(raw[date] ?? 0) });
	}
	return {
		days,
		total: days.reduce((n, d) => n + d.views, 0),
		since: dates[0],
	};
}
