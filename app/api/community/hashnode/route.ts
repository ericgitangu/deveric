import { createHmac, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { dropSnapshot } from "../../../lib/community/store";

// Hashnode webhook (post_published, post_updated, post_deleted). Polling the
// APIs stays the main path; this only makes a Hashnode change show at once by
// dropping the cached snapshot and rebuilding /community.
//
// Hashnode signs each delivery in x-hashnode-signature. Its webhooks send
// "sha256=<hex>", an HMAC-SHA256 of the request body with the secret set in
// Hashnode's dashboard (HASHNODE_WEBHOOK_SECRET). The older "t=<ms>,v1=<hex>"
// form, signed over `${t}.${JSON.stringify(payload)}`, is still accepted.
export const dynamic = "force-dynamic";

const MAX_AGE_MS = 5 * 60_000;

function same(sig: string, want: Buffer): boolean {
	if (!/^[0-9a-f]+$/i.test(sig)) return false;
	const got = Buffer.from(sig, "hex");
	return got.length === want.length && timingSafeEqual(new Uint8Array(got), new Uint8Array(want));
}

const hmac = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest();

function valid(header: string | null, text: string, payload: unknown, secret: string): boolean {
	if (!header) return false;
	const h = header.trim();

	if (h.toLowerCase().startsWith("sha256=")) {
		const sig = h.slice("sha256=".length).trim();
		// The dashboard shows the secret as "whsec_..."; try it with and without the prefix.
		const keys = secret.startsWith("whsec_") ? [secret, secret.slice(6)] : [secret];
		const bodies = payload === undefined ? [text] : [text, JSON.stringify(payload)];
		return keys.some((k) => bodies.some((b) => same(sig, hmac(k, b))));
	}

	const parts = Object.fromEntries(
		h.split(",").map((p) => {
			const i = p.indexOf("=");
			return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
		}),
	);
	const t = Number(parts.t);
	if (!Number.isFinite(t) || Math.abs(Date.now() - t) > MAX_AGE_MS) return false;
	const signed = payload === undefined ? `${t}.` : `${t}.${JSON.stringify(payload)}`;
	return same(parts.v1 ?? "", hmac(secret, signed));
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
	if (!valid(request.headers.get("x-hashnode-signature"), text, payload, secret)) {
		return NextResponse.json({ ok: false }, { status: 401 });
	}

	await dropSnapshot();
	revalidatePath("/community");
	return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
