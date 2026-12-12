import { createHmac, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { dropSnapshot } from "../../../lib/community/store";

// Hashnode webhook (post_published, post_updated, post_deleted). Polling the
// APIs stays the main path; this only makes a Hashnode change show at once by
// dropping the cached snapshot and rebuilding /community.
//
// Hashnode signs each delivery: x-hashnode-signature: t=<ms>,v1=<hex>, where
// v1 = HMAC-SHA256(secret, `${t}.${JSON.stringify(payload)}`). The secret is
// set in Hashnode's dashboard and lives in HASHNODE_WEBHOOK_SECRET.
export const dynamic = "force-dynamic";

const MAX_AGE_MS = 5 * 60_000;

function valid(header: string | null, payload: unknown, secret: string): boolean {
	if (!header) return false;
	const parts = Object.fromEntries(
		header.split(",").map((p) => {
			const i = p.indexOf("=");
			return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
		}),
	);
	const t = Number(parts.t);
	const sig = parts.v1 ?? "";
	if (!Number.isFinite(t) || !/^[0-9a-f]+$/i.test(sig)) return false;
	if (Math.abs(Date.now() - t) > MAX_AGE_MS) return false;
	const signed = payload === undefined ? `${t}.` : `${t}.${JSON.stringify(payload)}`;
	const want = createHmac("sha256", secret).update(signed).digest();
	const got = Buffer.from(sig, "hex");
	return got.length === want.length && timingSafeEqual(new Uint8Array(got), new Uint8Array(want));
}

export async function POST(request: Request) {
	const secret = (process.env.HASHNODE_WEBHOOK_SECRET ?? "").trim();
	if (!secret) return NextResponse.json({ ok: false }, { status: 503 });

	const text = await request.text();
	let payload: unknown;
	try {
		payload = text ? JSON.parse(text) : undefined;
	} catch {
		return NextResponse.json({ ok: false }, { status: 400 });
	}
	if (!valid(request.headers.get("x-hashnode-signature"), payload, secret)) {
		return NextResponse.json({ ok: false }, { status: 401 });
	}

	await dropSnapshot();
	revalidatePath("/community");
	return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
