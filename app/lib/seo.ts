import type { Metadata } from "next";

export const SITE_URL = "https://developer.ericgitangu.com";
export const SITE_NAME = "Eric Gitangu";
export const TWITTER_HANDLE = "@dev_ericgitangu";

// The root app/opengraph-image.tsx card only reaches "/" and the routes that
// inherit it; a route with its own openGraph block (every post) lost it, so
// shares of a post rendered with no image. Set it explicitly here.
const SHARE_IMAGE = {
	url: "/opengraph-image",
	width: 1200,
	height: 630,
	alt: "Eric Gitangu — Software Engineering Lead & Architect",
};

// Google truncates snippets around 155-160 chars. Cut on a word boundary so
// long MDX frontmatter descriptions (up to ~400 chars) stay readable in SERPs;
// the full text still renders on the page itself.
export function snippet(text: string, max = 158): string {
	if (text.length <= max) {
		return text;
	}
	const cut = text.slice(0, max - 1);
	return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:—–-]+$/, "")}…`;
}

// next/og (Satori) renders OG cards with its bundled Latin font. A glyph that
// font lacks — the Mac modifier-key symbols that appear in some descriptions,
// e.g. the "⌘K" in the portfolio project — makes Satori fetch a dynamic font
// for that glyph, which 400s at build ("Failed to load dynamic font for ⌘").
// The card is a share preview, so map those symbols to words before rendering.
// The real MDX text (page body, meta description) keeps the glyph untouched.
const OG_GLYPH_WORDS: Record<string, string> = {
	"⌘": "Cmd ",
	"⌥": "Opt ",
	"⌃": "Ctrl ",
	"⇧": "Shift ",
	"⏎": "Enter ",
	"⌫": "Delete ",
};
export function ogText(text: string): string {
	return text
		.replace(/[⌘⌥⌃⇧⏎⌫]/g, (g) => OG_GLYPH_WORDS[g] ?? "")
		.replace(/\s{2,}/g, " ")
		.trim();
}

// Metadata for a slug that doesn't exist (the route 404s): no canonical, no
// indexing, no inherited section title.
// Post titles carry the site name for search results ("… | Eric Gitangu").
// On the site itself (headings, listings, breadcrumbs, schema headline) that
// suffix is noise, so strip it there and keep it in the <title> tag only.
export function displayTitle(title: string): string {
	return title.replace(/\s*[|·]\s*Eric Gitangu$/, "");
}

export const NOT_FOUND_METADATA: Metadata = {
	title: "Page not found",
	alternates: { canonical: null },
	robots: { index: false, follow: true },
};

// Per-route metadata. Every route MUST set its own canonical — a canonical on
// the root layout is inherited by all children and tells Google every page is
// a duplicate of "/". Relative paths resolve against metadataBase.
export function pageMetadata({
	title,
	description: fullDescription,
	path,
}: {
	title: string;
	description: string;
	path: string;
}): Metadata {
	const description = snippet(fullDescription);
	// A title that already carries the site name must not get it appended again
	// by the layout template or the OG title.
	const hasSiteName = title.includes(SITE_NAME);
	return {
		title: hasSiteName ? { absolute: title } : title,
		description,
		alternates: { canonical: path },
		openGraph: {
			title: hasSiteName ? title : `${title} · ${SITE_NAME}`,
			description,
			url: path,
			siteName: SITE_NAME,
			locale: "en_US",
			type: "website",
			images: [SHARE_IMAGE],
		},
		twitter: {
			card: "summary_large_image",
			title: hasSiteName ? title : `${title} · ${SITE_NAME}`,
			description,
			site: TWITTER_HANDLE,
			creator: TWITTER_HANDLE,
			images: [SHARE_IMAGE.url],
		},
	};
}
