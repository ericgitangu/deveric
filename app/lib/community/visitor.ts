import "server-only";
import { randomUUID } from "node:crypto";
import type { NextResponse } from "next/server";

// An anonymous visitor id for reactions and reader counts: a random value in a
// first-party cookie, not tied to an account, a name or a device. The store
// only ever keeps a salted hash of it.

const COOKIE = "dv_vid";
const ONE_YEAR_S = 365 * 86_400;
const SHAPE = /^[0-9a-f-]{36}$/;

export type Visitor = { id: string; fresh: boolean; address: string };

export function visitor(request: Request): Visitor {
	const raw = request.headers.get("cookie") ?? "";
	const found = raw
		.split(";")
		.map((c) => c.trim())
		.find((c) => c.startsWith(`${COOKIE}=`))
		?.slice(COOKIE.length + 1);
	const fwd = request.headers.get("x-forwarded-for") ?? "";
	const address = fwd.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
	if (found && SHAPE.test(found)) return { id: found, fresh: false, address };
	return { id: randomUUID(), fresh: true, address };
}

/** Set the cookie when this request made a new id. */
export function keepVisitor<T>(res: NextResponse<T>, v: Visitor): NextResponse<T> {
	if (v.fresh) {
		res.cookies.set(COOKIE, v.id, {
			httpOnly: true,
			secure: true,
			sameSite: "lax",
			path: "/",
			maxAge: ONE_YEAR_S,
		});
	}
	return res;
}

/** Same-origin only: browsers send Origin on POST. */
export function sameOrigin(request: Request): boolean {
	const origin = request.headers.get("origin");
	if (!origin) return true;
	try {
		return new URL(origin).host === new URL(request.url).host;
	} catch {
		return false;
	}
}

const BOT = /bot|crawl|spider|slurp|preview|fetch|monitor|headless|lighthouse|curl|wget|python|axios/i;

/** Crawlers and link previews don't count as readers. */
export function looksLikeBot(request: Request): boolean {
	return BOT.test(request.headers.get("user-agent") ?? "");
}
