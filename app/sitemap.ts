import type { MetadataRoute } from "next";
import { allPosts, allProjects } from "contentlayer/generated";
import { SITE_URL } from "@/lib/seo";

// Static: built once per deploy, every URL on the canonical host. Posts and
// projects only change with a deploy, so nothing here needs a function run.
// Other hosts (*.vercel.app aliases, previews) are noindex via
// next.config.mjs and are never submitted to a search engine.

type StaticEntry = {
	path: string;
	changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
	priority: number;
};

const staticPages: StaticEntry[] = [
	{ path: "/", changeFrequency: "weekly", priority: 1.0 },
	{ path: "/about", changeFrequency: "monthly", priority: 0.9 },
	{ path: "/projects", changeFrequency: "weekly", priority: 0.9 },
	{ path: "/blog", changeFrequency: "daily", priority: 0.9 },
	{ path: "/journal", changeFrequency: "weekly", priority: 0.7 },
	{ path: "/certifications", changeFrequency: "monthly", priority: 0.7 },
	{ path: "/community", changeFrequency: "weekly", priority: 0.7 },
	{ path: "/contact", changeFrequency: "yearly", priority: 0.6 },
	{ path: "/fun", changeFrequency: "monthly", priority: 0.5 },
	{ path: "/privacy", changeFrequency: "yearly", priority: 0.2 },
	{ path: "/terms", changeFrequency: "yearly", priority: 0.2 },
];

export default function sitemap(): MetadataRoute.Sitemap {
	const base = SITE_URL;
	// Published projects only (unpublished MDX used to leak in via fs scan).
	// lastModified from frontmatter `date`: file mtime on Vercel is the clone
	// time, so it changed every deploy and told Google nothing.
	const projectEntries: MetadataRoute.Sitemap = allProjects
		.filter((p) => p.published)
		.map((p) => ({
			url: `${base}/projects/${p.slug}`,
			...(p.date ? { lastModified: new Date(p.date) } : {}),
			changeFrequency: "monthly" as const,
			priority: 0.7,
		}));

	// Listing pages 2+ (/projects/page/N, /blog/page/N) are left out on
	// purpose: they are navigation, reachable from the listings' prev/next
	// links, and every page they link to is already listed here.

	return [
		...staticPages.map((p) => ({
			url: `${base}${p.path}`,
			changeFrequency: p.changeFrequency,
			priority: p.priority,
		})),
		...projectEntries,
		...allPosts
			.filter((p) => p.published)
			.map((p) => ({
				url: `${base}/blog/${p.slug}`,
				lastModified: new Date(p.date),
				changeFrequency: "monthly" as const,
				priority: 0.8,
			})),
	];
}
