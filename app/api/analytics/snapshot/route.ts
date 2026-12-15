import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import {
	fetchVercelDaily,
	PAGEVIEWS_TAG,
	storeDays,
} from "../../../lib/pageviews";

// Daily Vercel cron (vercel.json): copies recent daily page views from Vercel
// Web Analytics into Redis. The trailing 3-day window re-writes recent days so
// late-arriving events are corrected. `?backfill=1` pulls the full 31 days
// Hobby retention allows. Same CRON_SECRET bearer check as the community cron,
// except this route fails closed: with no secret configured it refuses.
export const dynamic = "force-dynamic";

const DAY = 86_400_000;

export async function GET(request: Request) {
	const secret = (process.env.CRON_SECRET ?? "").trim();
	if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
		return NextResponse.json({ ok: false }, { status: 401 });
	}
	const backfill = new URL(request.url).searchParams.get("backfill") === "1";
	const now = Date.now();
	const since = new Date(now - (backfill ? 30 : 3) * DAY).toISOString();
	const until = new Date(now).toISOString();
	try {
		const days = await fetchVercelDaily(since, until);
		const stored = await storeDays(days);
		// Pages are prerendered, so fresh numbers need an explicit refresh: drop
		// the cached history (tag), then re-render every page's footer (layout).
		revalidateTag(PAGEVIEWS_TAG);
		revalidatePath("/", "layout");
		return NextResponse.json(
			{ ok: true, fetched: days.length, stored },
			{ headers: { "Cache-Control": "no-store" } },
		);
	} catch (err) {
		return NextResponse.json(
			{ ok: false, error: err instanceof Error ? err.message : "unknown" },
			{ status: 502 },
		);
	}
}
