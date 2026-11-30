import { NextResponse } from "next/server";
import { buildSearchDocs } from "@/lib/search/corpus";
import type { SearchIndexPayload } from "@/lib/search/types";

// The whole searchable corpus as one static JSON file, rendered once at build.
// The client fetches it lazily (first focus of a search box or the palette)
// and builds its MiniSearch index in memory, so typing never waits on the
// network. scripts/search-ingest.mjs reads the same file to embed content
// into Postgres, so lexical and semantic search always index the same text.
export const dynamic = "force-static";

export function GET() {
	const payload: SearchIndexPayload = { version: 1, docs: buildSearchDocs() };
	return NextResponse.json(payload, {
		headers: {
			// Browsers must revalidate every load: with stale-while-revalidate
			// they served the previous build's index once after a deploy
			// (observed locally: sections without anchors). The CDN may keep it
			// an hour; each Vercel deployment starts with an empty CDN cache.
			"Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
			// Data for the search UI, not a page: keep it out of search results.
			"X-Robots-Tag": "noindex",
		},
	});
}
