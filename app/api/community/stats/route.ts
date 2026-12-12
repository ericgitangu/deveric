import { NextResponse } from "next/server";
import { getSeries, getSnapshot } from "../../../lib/community/store";

// Live numbers for the community page. The CDN holds an answer for a minute
// and may serve it stale for five while it refreshes, so a traffic spike
// costs one upstream read a minute, not one per visitor.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
	const days = Math.min(120, Math.max(1, Number(new URL(request.url).searchParams.get("days")) || 30));
	const [snapshot, series] = await Promise.all([getSnapshot(), getSeries(days)]);
	return NextResponse.json(
		{ snapshot, series },
		{ headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
	);
}
