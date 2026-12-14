// What the palette offers before (and beside) search results: the site's
// pages with their "G then …" shortcuts, and a few actions. Contact details
// match app/contact/page.tsx and the business card; the social profiles come
// from app/data/channels.ts, so a new profile there shows up here too.

import { channels } from "@/data/channels";
import { COMMUNITY_NAME, DISCORD_INVITE } from "@/data/community";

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

const CHANNEL_LABELS: Record<string, string> = {
	x: "Open X (Twitter)",
	whatsapp: "Message on WhatsApp",
};

// Extra words each profile answers to, beyond its name and handle.
const CHANNEL_KEYWORDS: Record<string, string> = {
	github: "code repositories source open",
	linkedin: "profile connect network career",
	x: "twitter tweets follow social",
	devdotto: "dev.to devto articles posts blog writing",
	hashnode: "articles posts blog writing",
	quora: "answers questions",
	reddit: "posts comments threads",
	whatsapp: "chat message text call phone",
};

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

const DISCORD = channels.find((c) => c.brand === "discord");

export const ACTIONS: PaletteAction[] = [
	{
		id: "discord",
		label: `Join the ${COMMUNITY_NAME} Discord server`,
		detail: `Opens the invite to ${COMMUNITY_NAME}, the Discord server for engineers, in a new tab.`,
		keywords: "discord community server join chat engineers invite members deveric engineering talk",
		kind: "external",
		value: DISCORD?.href ?? DISCORD_INVITE,
	},
	{
		id: "copy-email",
		label: "Copy email address",
		detail: `Copies ${EMAIL} to your clipboard.`,
		keywords: "email mail contact hire message reach",
		kind: "copy",
		value: EMAIL,
	},
	{
		id: "email",
		label: "Send an email",
		detail: `Opens your mail app with a new message to ${EMAIL}.`,
		keywords: "email mail write contact hire message reach gmail",
		kind: "external",
		value: `mailto:${EMAIL}`,
	},
	{
		id: "resume",
		label: "Open interactive résumé",
		detail: "Opens resume.ericgitangu.com in a new tab.",
		keywords: "resume cv experience work history hire career",
		kind: "external",
		value: "https://resume.ericgitangu.com",
	},
	{
		id: "vcard",
		label: "Save contact card",
		detail: "Downloads Eric's contact card (vCard) for your phone or address book.",
		keywords: "vcard contact card save phone address book business card download",
		kind: "external",
		value: "/eric-gitangu.vcf",
	},
	...channels
		.filter((c) => c.brand !== "gmail" && c.brand !== "discord")
		.map((c) => ({
			id: c.brand,
			label: CHANNEL_LABELS[c.brand] ?? `Open ${c.name}`,
			detail: `Opens ${c.name} (${c.handle}) in a new tab.`,
			keywords: `${c.name} ${c.handle} ${CHANNEL_KEYWORDS[c.brand] ?? ""}`,
			kind: "external" as const,
			value: c.href,
		})),
	{
		id: "reflekt",
		label: "Open Reflekt journal",
		detail: "Opens reflect.ericgitangu.com, the AI journaling app, in a new tab.",
		keywords: "reflekt reflect journal journaling diary app",
		kind: "external",
		value: "https://reflect.ericgitangu.com",
	},
	{
		id: "unicorns",
		label: "Open Unicorns",
		detail: "Opens unicorns.ericgitangu.com in a new tab.",
		keywords: "unicorns startup venture business platform",
		kind: "external",
		value: "https://unicorns.ericgitangu.com",
	},
	{
		id: "rss",
		label: "Subscribe to the blog",
		detail: "Opens the RSS feed for your reader.",
		keywords: "rss feed subscribe follow posts newsletter",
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
