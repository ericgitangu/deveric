import { NextResponse } from "next/server";
import { publishedPosts } from "../../../blog/posts";
import { beatReader, getReaderStats } from "../../../lib/community/store";
import { keepVisitor, looksLikeBot, sameOrigin, visitor } from "../../../lib/community/visitor";

// Readers per write-up. GET reads the counts for up to 20 posts (and, with
// total=1, the blog-wide totals). POST, sent when a post page opens and every
// 30 seconds while it stays open, counts this visitor as a reader (once,
// however often they come back) and checks them in as reading now.
export const dynamic = "force-dynamic";

const ALL = publishedPosts.map((p) => p.slug);
const SLUGS = new Set(ALL);

export async function GET(request: Request) {
	const params = new URL(request.url).searchParams;
	const slugs = (params.get("slugs") ?? "")
		.split(",")
		.filter((s) => SLUGS.has(s))
		.slice(0, 20);
	const { posts, total } = await getReaderStats(slugs, params.get("total") === "1" ? ALL : undefined);
	return NextResponse.json(
		{ readers: posts, total },
		{ headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" } },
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
	const stats = looksLikeBot(request)
		? (await getReaderStats([slug])).posts[slug]
		: await beatReader(slug, v.id);
	if (stats === null) return NextResponse.json({ ok: false }, { status: 503 });
	return keepVisitor(
		NextResponse.json({ ok: true, ...stats }, { headers: { "Cache-Control": "private, no-store" } }),
		v,
	);
}
