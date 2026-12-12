import { NextResponse } from "next/server";
import { getSnapshot, recordPoint } from "../../../lib/community/store";

// Daily Vercel cron (vercel.json). Page traffic already records a point an
// hour; this keeps the chart moving on quiet days. Vercel sends
// "Authorization: Bearer $CRON_SECRET" when that variable is set.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
	const secret = (process.env.CRON_SECRET ?? "").trim();
	if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
		return NextResponse.json({ ok: false }, { status: 401 });
	}
	const snapshot = await getSnapshot();
	const recorded = await recordPoint(snapshot);
	return NextResponse.json(
		{ ok: true, recorded },
		{ headers: { "Cache-Control": "no-store" } },
	);
}
