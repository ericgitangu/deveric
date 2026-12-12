import { NextResponse } from "next/server";
import { publishedPosts } from "../../../blog/posts";
import { getReactions, react } from "../../../lib/community/store";
import { REACTION_KINDS, type ReactionKind } from "../../../lib/community/types";

// Visitor reactions on write-ups. Only real post slugs and the three kinds
// are accepted; the store limits each visitor to one of each kind per post
// per day and 30 a minute overall.
export const dynamic = "force-dynamic";

const SLUGS = new Set(publishedPosts.map((p) => p.slug));

function visitor(request: Request): string {
	const fwd = request.headers.get("x-forwarded-for") ?? "";
	return fwd.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
}

export async function GET(request: Request) {
	const raw = new URL(request.url).searchParams.get("slugs") ?? "";
	const slugs = raw.split(",").filter((s) => SLUGS.has(s)).slice(0, 20);
	return NextResponse.json(
		{ reactions: await getReactions(slugs) },
		{ headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=60" } },
	);
}

export async function POST(request: Request) {
	// Same-origin only: browsers send Origin on POST.
	const origin = request.headers.get("origin");
	if (origin && new URL(origin).host !== new URL(request.url).host) {
		return NextResponse.json({ ok: false }, { status: 403 });
	}
	let body: { slug?: unknown; kind?: unknown };
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ ok: false }, { status: 400 });
	}
	const slug = typeof body.slug === "string" ? body.slug : "";
	const kind = body.kind as ReactionKind;
	if (!SLUGS.has(slug) || !REACTION_KINDS.includes(kind)) {
		return NextResponse.json({ ok: false }, { status: 400 });
	}
	const result = await react(slug, kind, visitor(request));
	if (!result.ok) {
		return NextResponse.json(result, { status: result.reason === "rate_limited" ? 429 : 503 });
	}
	return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
