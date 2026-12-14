import GithubSlugger from "github-slugger";
import { allProjects } from "contentlayer/generated";
import { publishedPosts } from "@/blog/posts";
import { projectArchitectureNames, projectTechNames } from "@/lib/projects/taxonomy";
import { bioData, education, experience, skillAreas } from "@/about/data";
import { certifications } from "@/certifications/data";
import { channels } from "@/data/channels";
import { COMMUNITY_NAME } from "@/data/community";
import { privacyPolicy } from "@/privacy/content";
import { termsOfService } from "@/terms/content";
import type { SearchDoc, SearchSection } from "./types";

// Builds the searchable corpus from the same sources the pages render from:
// published projects, published posts (newest first, via blog/posts.ts) and the
// fixed top-level pages. Runs at build time only (the index route is
// force-static), so the work here never reaches a request.

const STATIC_PAGES: Omit<SearchDoc, "id" | "type" | "sections" | "date" | "tags">[] = [
	{
		slug: "home",
		url: "/",
		title: "Home",
		description: "Eric Gitangu, software engineering lead and architect based in Nairobi.",
	},
	{
		slug: "about",
		url: "/about",
		title: "About",
		description:
			"Background, experience and core skills across full stack, ML/AI, DevOps and cloud architecture.",
	},
	{
		slug: "projects",
		url: "/projects",
		title: "Projects",
		description:
			"Projects across Rust, Go, TypeScript, Python, .NET and Java: fintech and core banking, AI/ML, distributed systems and developer tooling.",
	},
	{
		slug: "blog",
		url: "/blog",
		title: "Blog",
		description:
			"Daily engineering notes: real problems from diagnosis to production across architecture, payments, security and delivery pipelines.",
	},
	{
		slug: "journal",
		url: "/journal",
		title: "Journal",
		description: "Engineering journal: notes, lessons learned and work in progress.",
	},
	{
		slug: "community",
		url: "/community",
		title: "Community",
		description:
			"Deveric Engineering, the Discord server for engineers: join link, live member, DEV and Hashnode numbers, engagement over time and reactions on every write-up.",
	},
	{
		slug: "certifications",
		url: "/certifications",
		title: "Certifications",
		description:
			"Professional certifications and courses across cloud, AI/ML, security and software engineering.",
	},
	{
		slug: "contact",
		url: "/contact",
		title: "Contact",
		description:
			"Email, WhatsApp, LinkedIn, GitHub, X/Twitter, dev.to, Hashnode, Reddit, Quora and the Deveric Engineering Discord server.",
	},
	{
		slug: "fun",
		url: "/fun",
		title: "Fun",
		description: "A playable snake game and side experiments.",
	},
	{
		slug: "privacy",
		url: "/privacy",
		title: "Privacy policy",
		description:
			"What developer.ericgitangu.com and the Deveric Engineering Discord bot collect, why, and how long it is kept.",
	},
	{
		slug: "terms",
		url: "/terms",
		title: "Terms of service",
		description: "Terms for using developer.ericgitangu.com and the Deveric Engineering Discord bot.",
	},
];

const section = (heading: string | null, ...parts: (string | undefined)[]): SearchSection => ({
	heading,
	anchor: null,
	text: parts.filter(Boolean).join(" "),
});

/**
 * The words each fixed page shows, from the same data the page renders, so a
 * search for an employer, a skill, a certification or a social profile finds
 * the page that has it. Pages with no entry here are searched by title and
 * description only.
 */
function pageSections(slug: string): SearchSection[] {
	switch (slug) {
		case "home":
			return [
				section(null, bioData.summary, bioData.background.join(", ") + ".", bioData.passions.join(", ") + "."),
			];
		case "about":
			return [
				section(null, bioData.title, bioData.summary),
				...experience.map((r) =>
					section(`${r.title}, ${r.company}`, `${r.period}, ${r.location}.`, r.summary, r.highlights.join(" ")),
				),
				section(
					"Education",
					`${education.degree}, ${education.school}, ${education.period}.`,
					education.honors.map((h) => h.label).join(", ") + ".",
				),
				...skillAreas.map((a) =>
					section(
						a.title,
						a.description,
						a.highlights.join(" "),
						a.technologies.map((t) => t.name).join(", ") + ".",
					),
				),
			];
		case "certifications":
			return certifications.map((c) => section(c.name, `${c.authority}, ${c.domain}, ${c.date}.`));
		case "contact":
			return channels.map((c) => section(c.name, c.handle));
		case "community":
			return [
				section(
					null,
					`Join ${COMMUNITY_NAME}, Eric Gitangu's Discord server for software engineers: project case studies, every engineering write-up from the blog, and the conversations around them.`,
					"Projects are shared as they ship, and you can ask about any of them. Live member, DEV and Hashnode numbers.",
				),
			];
		case "journal":
			return [
				section(
					"Reflekt",
					"A modern, AI-powered journaling application with a Next.js frontend and serverless Rust microservices on AWS.",
					"AI-powered insights with sentiment analysis and reflective questions. Gamification with points, levels, achievements and streaks. Interactive analytics with mood trends and writing patterns.",
				),
			];
		case "fun":
			return [section(null, "Play snake in the browser, with the keyboard or by swiping.")];
		case "privacy":
			return [section(null, privacyPolicy.intro), ...privacyPolicy.sections.map((x) => section(x.heading, ...x.body))];
		case "terms":
			return [section(null, termsOfService.intro), ...termsOfService.sections.map((x) => section(x.heading, ...x.body))];
		default:
			return [];
	}
}

/**
 * MDX source → plain-text sections split on headings. Code fences are
 * dropped (they drown prose in tokens and rarely match what people type);
 * inline code keeps its text. JSX tags are removed but their text stays.
 */
export function mdxToSections(raw: string): SearchSection[] {
	const withoutCode = raw.replace(/```[\s\S]*?```/g, "\n").replace(/~~~[\s\S]*?~~~/g, "\n");
	const sections: SearchSection[] = [];
	// Same slugger and version as rehype-slug (contentlayer.config.js), fed
	// every heading in document order so duplicate headings get the same -1,
	// -2 suffixes the rendered page uses.
	const slugger = new GithubSlugger();
	let heading: string | null = null;
	let anchor: string | null = null;
	let buffer: string[] = [];

	const flush = () => {
		const text = cleanInline(buffer.join(" "));
		if (text.length > 0) sections.push({ heading, anchor, text });
		buffer = [];
	};

	for (const line of withoutCode.split("\n")) {
		if (/^\s*(import|export)\s/.test(line)) continue;
		const h = /^\s*#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
		if (h) {
			flush();
			heading = cleanInline(h[1]) || null;
			anchor = heading ? slugger.slug(heading) : null;
			continue;
		}
		buffer.push(line);
	}
	flush();
	return sections;
}

function cleanInline(s: string): string {
	return s
		.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1") // images → alt text
		.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // links → link text
		.replace(/<\/?[A-Za-z][^>]*>/g, " ") // JSX / HTML tags
		.replace(/\{\/\*[\s\S]*?\*\/\}/g, " ") // MDX comments
		.replace(/`([^`]*)`/g, "$1") // inline code
		.replace(/^\s*>\s?/gm, "") // blockquote markers
		.replace(/^\s*[-*+]\s+/gm, "") // list bullets
		.replace(/^\s*\d+\.\s+/gm, "") // ordered list markers
		.replace(/\|/g, " ") // table pipes
		.replace(/^\s*:?-{3,}:?\s*$/gm, " ") // rules and table separators
		.replace(/(\*\*|__|\*|_|~~)(\S[\s\S]*?\S|\S)\1/g, "$2") // emphasis
		.replace(/&nbsp;/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

export function buildSearchDocs(): SearchDoc[] {
	const projects: SearchDoc[] = allProjects
		.filter((p) => p.published)
		.map((p) => ({
			id: `project:${p.slug}`,
			type: "project" as const,
			slug: p.slug,
			url: `/projects/${p.slug}`,
			title: p.title,
			description: p.description,
			date: p.date ? new Date(p.date).toISOString() : null,
			// Stack and architecture names, so "rust" or "event-driven" finds a
			// project even where the write-up never spells the word out.
			tags: [...projectTechNames(p), ...projectArchitectureNames(p)],
			sections: mdxToSections(p.body.raw),
		}))
		// Stable order keeps the emitted JSON byte-identical across builds.
		.sort((a, b) => a.slug.localeCompare(b.slug));

	const posts: SearchDoc[] = publishedPosts.map((p) => ({
		id: `post:${p.slug}`,
		type: "post" as const,
		slug: p.slug,
		url: `/blog/${p.slug}`,
		title: p.title,
		description: p.description,
		date: new Date(p.date).toISOString(),
		tags: p.tags ?? [],
		sections: mdxToSections(p.body.raw),
	}));

	const pages: SearchDoc[] = STATIC_PAGES.map((p) => ({
		...p,
		id: `page:${p.slug}`,
		type: "page" as const,
		date: null,
		tags: [],
		sections: pageSections(p.slug),
	}));

	return [...pages, ...projects, ...posts];
}
