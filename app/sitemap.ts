import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { allPosts, allProjects } from "contentlayer/generated";
import { staticPageParams } from "@/lib/pagination";
import { projectPageCount } from "./projects/order";
import { postPageCount } from "./blog/posts";

// Render at request time so URLs match whichever host served the sitemap —
// the canonical is developer.ericgitangu.com but the host header is whatever
// Vercel routes through. Cross-host sitemap entries get rejected by Google.
export const dynamic = "force-dynamic";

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

// Next 15: headers() is async.
async function resolveBase(): Promise<string> {
	const h = await headers();
	const host = h.get("x-forwarded-host") ?? h.get("host") ?? "developer.ericgitangu.com";
	const proto = h.get("x-forwarded-proto") ?? "https";
	return `${proto}://${host}`;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const base = await resolveBase();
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

	// Listing pages 2+ (page 1 is the listing URL above). They are thin
	// navigation pages, so they rank below the content they link to.
	const listingPages: MetadataRoute.Sitemap = [
		...staticPageParams(projectPageCount()).map(({ page }) => `/projects/page/${page}`),
		...staticPageParams(postPageCount()).map(({ page }) => `/blog/page/${page}`),
	].map((path) => ({
		url: `${base}${path}`,
		changeFrequency: "weekly" as const,
		priority: 0.4,
	}));

	return [
		...staticPages.map((p) => ({
			url: `${base}${p.path}`,
			changeFrequency: p.changeFrequency,
			priority: p.priority,
		})),
		...listingPages,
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
