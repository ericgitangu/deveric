import { NextResponse } from "next/server";
import { publishedPosts } from "../../../blog/posts";
import { countReader, getReaders } from "../../../lib/community/store";
import { keepVisitor, looksLikeBot, sameOrigin, visitor } from "../../../lib/community/visitor";

// Unique readers per write-up. GET reads the counts for up to 20 posts; POST
// counts this visitor as a reader of one post (once, however often they come
// back) and returns the new count.
export const dynamic = "force-dynamic";

const SLUGS = new Set(publishedPosts.map((p) => p.slug));

export async function GET(request: Request) {
	const raw = new URL(request.url).searchParams.get("slugs") ?? "";
	const slugs = raw.split(",").filter((s) => SLUGS.has(s)).slice(0, 20);
	return NextResponse.json(
		{ readers: await getReaders(slugs) },
		{ headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" } },
	);
}

export async function POST(request: Request) {
	if (!sameOrigin(request)) return NextResponse.json({ ok: false }, { status: 403 });
	let slug = "";
	try {
		const body = (await request.json()) as { slug?: unknown };
		slug = typeof body.slug === "string" ? body.slug : "";
	} catch {
		return NextResponse.json({ ok: false }, { status: 400 });
	}
	if (!SLUGS.has(slug)) return NextResponse.json({ ok: false }, { status: 400 });
	const v = visitor(request);
	const readers = looksLikeBot(request)
		? (await getReaders([slug]))[slug]
		: await countReader(slug, v.id);
	if (readers === null) return NextResponse.json({ ok: false }, { status: 503 });
	return keepVisitor(
		NextResponse.json({ ok: true, readers }, { headers: { "Cache-Control": "private, no-store" } }),
		v,
	);
}
