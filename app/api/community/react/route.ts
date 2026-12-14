import { NextResponse } from "next/server";
import { publishedPosts } from "../../../blog/posts";
import { getReactions, react, unreact } from "../../../lib/community/store";
import { REACTION_KINDS, type ReactionKind } from "../../../lib/community/types";
import { keepVisitor, sameOrigin, visitor } from "../../../lib/community/visitor";

// Visitor reactions on write-ups. Only real post slugs and the three kinds
// are accepted; each visitor can give each kind once per post (POST) and
// take it back (DELETE), and 30 of either a minute at most. Replies say which kinds this visitor already
// gave, so they aren't cached.
export const dynamic = "force-dynamic";

const SLUGS = new Set(publishedPosts.map((p) => p.slug));
const PRIVATE = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
	const raw = new URL(request.url).searchParams.get("slugs") ?? "";
	const slugs = raw.split(",").filter((s) => SLUGS.has(s)).slice(0, 20);
	const v = visitor(request);
	const { counts, mine } = await getReactions(slugs, v.fresh ? undefined : v.id);
	return keepVisitor(NextResponse.json({ reactions: counts, mine }, { headers: PRIVATE }), v);
}

type Change = typeof react;

async function change(request: Request, apply: Change) {
	if (!sameOrigin(request)) return NextResponse.json({ ok: false }, { status: 403 });
	let body: { slug?: unknown; kind?: unknown };
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ ok: false }, { status: 400 });
	}
	const slug = typeof body.slug === "string" ? body.slug : "";
	const kind = body.kind as ReactionKind;
	if (!(SLUGS.has(slug) && REACTION_KINDS.includes(kind))) {
		return NextResponse.json({ ok: false }, { status: 400 });
	}
	const v = visitor(request);
	const result = await apply(slug, kind, v.id, v.address);
	if (!result.ok) {
		return NextResponse.json(result, { status: result.reason === "rate_limited" ? 429 : 503 });
	}
	return keepVisitor(NextResponse.json(result, { headers: PRIVATE }), v);
}

export async function POST(request: Request) {
	return change(request, react);
}

export async function DELETE(request: Request) {
	return change(request, unreact);
}
