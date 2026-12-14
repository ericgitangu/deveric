// Filter vocabulary for /projects: languages, frameworks and architectures.
//
// Each project lists ids from here in its MDX frontmatter (`languages`,
// `frameworks`, `architectures`). Names are the projects' own spelling of
// themselves (Next.js, not NextJS; C#, not CSharp). Icons live in one sprite,
// public/icons/tech.svg, built by scripts/build-tech-icons.mjs from Simple
// Icons (CC0) and, where Simple Icons has no mark, Devicon (MIT). The
// architecture drawings in that sprite are this site's own.
//
// An unknown id in frontmatter fails the build (see assertKnownTags), so a
// typo cannot silently drop a project out of a filter.

import ICONS from "./tech-icons.json";

export type FacetGroup = "lang" | "fw" | "arch";

export type Facet = {
	id: string;
	group: FacetGroup;
	/** Display name, as the project or language spells it. */
	name: string;
	/** Sprite symbol id in /icons/tech.svg, or null to draw a monogram. */
	icon: string | null;
	/** Icon colour on the dark UI: the brand colour, lifted when too dark to see. */
	color: string;
	/** Architecture only: one plain line on what the pattern means here. */
	blurb?: string;
};

type Def = Omit<Facet, "group" | "color">;

// Brand colours come from the same sources as the marks (see
// tech-icons.json, written by the icon script). A colour too dark to see on
// this site's black background is mixed toward white until it reaches 4.5:1.
// Axum and Zustand have no compact official mark, so they show a monogram.
const ARCH_COLOR = "#a1a1aa";
const FALLBACK_COLOR = "#e4e4e7";

function colorOf(icon: string | null): string {
	if (!icon) return FALLBACK_COLOR;
	if (icon.startsWith("arch-")) return ARCH_COLOR;
	return (ICONS as Record<string, { display: string }>)[icon]?.display ?? FALLBACK_COLOR;
}


const LANGUAGES: Def[] = [
	{ id: "typescript", name: "TypeScript", icon: "typescript" },
	{ id: "javascript", name: "JavaScript", icon: "javascript" },
	{ id: "python", name: "Python", icon: "python" },
	{ id: "rust", name: "Rust", icon: "rust" },
	{ id: "go", name: "Go", icon: "go" },
	{ id: "java", name: "Java", icon: "java" },
	{ id: "csharp", name: "C#", icon: "csharp" },
	{ id: "cpp", name: "C++", icon: "cplusplus" },
	{ id: "kotlin", name: "Kotlin", icon: "kotlin" },
	{ id: "clojure", name: "Clojure", icon: "clojure" },
	{ id: "elixir", name: "Elixir", icon: "elixir" },
	{ id: "solidity", name: "Solidity", icon: "solidity" },
	{ id: "php", name: "PHP", icon: "php" },
];

const FRAMEWORKS: Def[] = [
	{ id: "nextjs", name: "Next.js", icon: "nextdotjs" },
	{ id: "react", name: "React", icon: "react" },
	{ id: "tailwindcss", name: "Tailwind CSS", icon: "tailwindcss" },
	{ id: "shadcnui", name: "shadcn/ui", icon: "shadcnui" },
	{ id: "tanstackquery", name: "TanStack Query", icon: "tanstack" },
	{ id: "redux", name: "Redux", icon: "redux" },
	{ id: "zustand", name: "Zustand", icon: null },
	{ id: "mui", name: "MUI", icon: "mui" },
	{ id: "bootstrap", name: "Bootstrap", icon: "bootstrap" },
	{ id: "vite", name: "Vite", icon: "vite" },
	{ id: "electron", name: "Electron", icon: "electron" },
	{ id: "jetpackcompose", name: "Jetpack Compose", icon: "jetpackcompose" },
	{ id: "fastapi", name: "FastAPI", icon: "fastapi" },
	{ id: "django", name: "Django", icon: "django" },
	{ id: "sqlalchemy", name: "SQLAlchemy", icon: "sqlalchemy" },
	{ id: "langgraph", name: "LangGraph", icon: "langgraph" },
	{ id: "express", name: "Express", icon: "express" },
	{ id: "fastify", name: "Fastify", icon: "fastify" },
	{ id: "prisma", name: "Prisma", icon: "prisma" },
	{ id: "springboot", name: "Spring Boot", icon: "springboot" },
	{ id: "aspnetcore", name: "ASP.NET Core", icon: "dotnet" },
	{ id: "blazor", name: "Blazor", icon: "blazor" },
	{ id: "axum", name: "Axum", icon: null },
	{ id: "tokio", name: "Tokio", icon: "tokio" },
];

const ARCHITECTURES: Def[] = [
	{
		id: "microservices",
		name: "Microservices",
		icon: "arch-microservices",
		blurb: "Small services, each owning one job, deployed on their own.",
	},
	{
		id: "serverless",
		name: "Serverless functions",
		icon: "arch-serverless",
		blurb: "Functions that run per request and cost nothing while idle.",
	},
	{
		id: "event-driven",
		name: "Event-driven",
		icon: "arch-event-driven",
		blurb: "Services publish events; others react, without waiting on each other.",
	},
	{
		id: "cqrs",
		name: "CQRS",
		icon: "arch-cqrs",
		blurb: "Writes and reads take separate paths, each shaped for its job.",
	},
	{
		id: "bff",
		name: "Backend for frontend",
		icon: "arch-bff",
		blurb: "One API layer shaped for the web and mobile clients that call it.",
	},
	{
		id: "hexagonal",
		name: "Clean / hexagonal",
		icon: "arch-hexagonal",
		blurb: "A core with no I/O; databases and providers plug in through ports.",
	},
	{
		id: "multi-tenant",
		name: "Multi-tenant SaaS",
		icon: "arch-multi-tenant",
		blurb: "One deployment serves many businesses, each kept apart.",
	},
	{
		id: "multi-agent",
		name: "Multi-agent AI",
		icon: "arch-multi-agent",
		blurb: "A supervisor routes work between specialised model workers.",
	},
	{
		id: "rag",
		name: "Retrieval-augmented (RAG)",
		icon: "arch-rag",
		blurb: "Answers are grounded in documents retrieved for each question.",
	},
	{
		id: "realtime",
		name: "Real-time streaming",
		icon: "arch-realtime",
		blurb: "Updates are pushed to the client over WebSocket or SSE as they happen.",
	},
	{
		id: "pwa",
		name: "PWA / offline-first",
		icon: "arch-pwa",
		blurb: "Installable web app that keeps working on a weak connection.",
	},
	{
		id: "static",
		name: "Static / Jamstack",
		icon: "arch-static",
		blurb: "Pages built ahead of time and served from a CDN or plain web server.",
	},
	{
		id: "headless",
		name: "Headless commerce / CMS",
		icon: "arch-headless",
		blurb: "The storefront is decoupled from the commerce or content backend.",
	},
	{
		id: "monorepo",
		name: "Monorepo",
		icon: "arch-monorepo",
		blurb: "Several apps and shared packages live and change in one repository.",
	},
	{
		id: "mvc",
		name: "Server-rendered MVC",
		icon: "arch-mvc",
		blurb: "One app: models, views and controllers, HTML rendered on the server.",
	},
	{
		id: "data-pipeline",
		name: "Data pipeline",
		icon: "arch-data-pipeline",
		blurb: "Records flow through validate, transform and load stages.",
	},
	{
		id: "blockchain",
		name: "Blockchain / dApp",
		icon: "arch-blockchain",
		blurb: "Selected records are anchored on a public ledger for verification.",
	},
];

export const GROUPS: { key: FacetGroup; label: string; field: TagField }[] = [
	{ key: "lang", label: "Languages", field: "languages" },
	{ key: "fw", label: "Frameworks", field: "frameworks" },
	{ key: "arch", label: "Architecture", field: "architectures" },
];

export type TagField = "languages" | "frameworks" | "architectures";

export const FACETS: Facet[] = [
	...LANGUAGES.map((d) => ({ ...d, group: "lang" as const, color: colorOf(d.icon) })),
	...FRAMEWORKS.map((d) => ({ ...d, group: "fw" as const, color: colorOf(d.icon) })),
	...ARCHITECTURES.map((d) => ({ ...d, group: "arch" as const, color: colorOf(d.icon) })),
];

const BY_KEY = new Map(FACETS.map((f) => [`${f.group}:${f.id}`, f]));

export function facet(group: FacetGroup, id: string): Facet | undefined {
	return BY_KEY.get(`${group}:${id}`);
}

type Tagged = {
	slug: string;
	languages?: string[];
	frameworks?: string[];
	architectures?: string[];
};

/** Throws on any id that is not in the vocabulary above. Run at build. */
export function assertKnownTags(projects: Tagged[]): void {
	const problems: string[] = [];
	for (const p of projects) {
		for (const g of GROUPS) {
			for (const id of p[g.field] ?? []) {
				if (!facet(g.key, id)) problems.push(`${p.slug}: unknown ${g.field} id "${id}"`);
			}
		}
	}
	if (problems.length) {
		throw new Error(
			`Project tags not in app/lib/projects/taxonomy.ts:\n${problems.join("\n")}`,
		);
	}
}

/** A project's tags as "group:id" keys, in vocabulary order. */
export function projectTagKeys(p: Tagged): string[] {
	const keys: string[] = [];
	for (const g of GROUPS) {
		for (const id of p[g.field] ?? []) keys.push(`${g.key}:${id}`);
	}
	return keys;
}

/** Display names of a project's languages and frameworks (search tags, JSON-LD). */
export function projectTechNames(p: Tagged): string[] {
	return [
		...(p.languages ?? []).map((id) => facet("lang", id)?.name ?? id),
		...(p.frameworks ?? []).map((id) => facet("fw", id)?.name ?? id),
	];
}

export function projectArchitectureNames(p: Tagged): string[] {
	return (p.architectures ?? []).map((id) => facet("arch", id)?.name ?? id);
}
