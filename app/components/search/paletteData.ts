// What the palette offers before (and beside) search results: the site's
// pages with their "G then …" shortcuts, and a few actions. Contact details
// match app/contact/page.tsx and the business card.

export type GoTo = {
	label: string;
	url: string;
	/** Second key of the "G then …" shortcut, or null when the page has none. */
	chord: string | null;
	/** search-index.json id of the page, for its description in the preview. */
	docId: string;
};

export const GO_TO: GoTo[] = [
	{ label: "Home", url: "/", chord: "h", docId: "page:home" },
	{ label: "About", url: "/about", chord: "a", docId: "page:about" },
	{ label: "Projects", url: "/projects", chord: "p", docId: "page:projects" },
	{ label: "Blog", url: "/blog", chord: "b", docId: "page:blog" },
	{ label: "Community", url: "/community", chord: "o", docId: "page:community" },
	{ label: "Journal", url: "/journal", chord: "j", docId: "page:journal" },
	{ label: "Contact", url: "/contact", chord: "c", docId: "page:contact" },
	{ label: "Fun", url: "/fun", chord: "f", docId: "page:fun" },
	{ label: "Certifications", url: "/certifications", chord: null, docId: "page:certifications" },
];

export const EMAIL = "developer.ericgitangu@gmail.com";

export type PaletteAction = {
	id: string;
	label: string;
	/** What happens, shown in the preview before anyone presses Enter. */
	detail: string;
	/** Extra words the action answers to when typed. */
	keywords: string;
	kind: "copy" | "external" | "internal";
	value: string;
};

export const ACTIONS: PaletteAction[] = [
	{
		id: "copy-email",
		label: "Copy email address",
		detail: `Copies ${EMAIL} to your clipboard.`,
		keywords: "email mail contact hire message",
		kind: "copy",
		value: EMAIL,
	},
	{
		id: "resume",
		label: "Open interactive résumé",
		detail: "Opens resume.ericgitangu.com in a new tab.",
		keywords: "resume cv experience work history",
		kind: "external",
		value: "https://resume.ericgitangu.com",
	},
	{
		id: "github",
		label: "Open GitHub",
		detail: "Opens github.com/ericgitangu in a new tab.",
		keywords: "code repositories source",
		kind: "external",
		value: "https://github.com/ericgitangu",
	},
	{
		id: "linkedin",
		label: "Open LinkedIn",
		detail: "Opens linkedin.com/in/ericgitangu in a new tab.",
		keywords: "profile connect network",
		kind: "external",
		value: "https://www.linkedin.com/in/ericgitangu",
	},
	{
		id: "rss",
		label: "Subscribe to the blog",
		detail: "Opens the RSS feed for your reader.",
		keywords: "rss feed subscribe follow posts",
		kind: "internal",
		value: "/blog/rss.xml",
	},
];

/** Every typed word must start a word in the action's label or keywords. */
export function matchActions(query: string): PaletteAction[] {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	if (words.length === 0) return [];
	return ACTIONS.filter((a) => {
		const haystack = `${a.label} ${a.keywords}`.toLowerCase().split(/[^a-zà-ÿ0-9]+/);
		return words.every((w) => haystack.some((h) => h.startsWith(w)));
	});
}
