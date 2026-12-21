import { notFound } from "next/navigation";
import { allProjects } from "contentlayer/generated";
import { Mdx } from "@/components/mdx";
import { Header } from "./header";
import "./mdx.css";
import { ReportView } from "./view";
import { redis, redisConfigured } from "@/lib/redis";
import type { Metadata } from "next";
import { NOT_FOUND_METADATA, pageMetadata } from "@/lib/seo";
import {
	breadcrumbSchema,
	jsonLdScript,
	projectSchema,
} from "@/lib/structured-data";
import { facet } from "@/lib/projects/taxonomy";

// ISR: prerender every project at build and regenerate at most every ten
// minutes, so the view count is up to 10 min stale (once a minute spent a
// function run per busy minute of the team's CPU hours). `force-static` is
// what makes // `revalidate` take effect here. @upstash/redis (nodejs platform) hard-codes
// `cache: "no-store"` on its fetch, and in Next 15 a no-store fetch opts the
// route into dynamic rendering. Without this line every visit paid a
// serverless render plus a Redis round trip (`Cache-Control: private,
// no-store`, x-vercel-cache MISS). `force-static` does not set fetchCache, so
// the Redis read is still not stored in the Data Cache and each regeneration
// reads a fresh count. Same behaviour as /blog/[slug], which is prerendered.
export const dynamic = "force-static";
export const revalidate = 600;

type Params = { slug: string };
// Next 15: params is a Promise in pages, layouts and generateMetadata.
type Props = { params: Promise<Params> };

export async function generateStaticParams(): Promise<Params[]> {
	return allProjects
		.filter((p) => p.published)
		.map((p) => ({
			slug: p.slug,
		}));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { slug } = await params;
	const project = allProjects.find((p) => p.slug === slug);
	// Unknown slug: the page 404s. Without this the 404 inherited the
	// section layout's title and canonical, and the root's "index, follow"
	// beside Next's own "noindex".
	if (!project) {
		return NOT_FOUND_METADATA;
	}
	const base = pageMetadata({
		title: project.title,
		description: project.seoDescription ?? project.description,
		path: `/projects/${project.slug}`,
	});
	// Point og:image / twitter:image at the per-project card
	// (app/projects/[slug]/opengraph-image.tsx) instead of the inherited
	// site-wide share image, so link previews are project-specific.
	const ogImage = {
		url: project.image ?? `/projects/${project.slug}/opengraph-image`,
		width: 1200,
		height: 630,
		alt: project.title,
	};
	return {
		...base,
		openGraph: {
			...base.openGraph,
			type: "article",
			images: [ogImage],
			...(project.date ? { publishedTime: project.date } : {}),
			authors: ["Eric Gitangu"],
		},
		twitter: {
			...(base.twitter ?? {}),
			images: [ogImage.url],
		},
	};
}

export default async function PostPage({ params }: Props) {
	const { slug } = await params;
	const project = allProjects.find((project) => project.slug === slug);

	if (!project) {
		notFound();
	}

	// Zero views when Upstash is not configured at all (local/preview build
	// without env vars), as in ../listing.tsx; configured errors still throw.
	const views = redisConfigured()
		? (await redis.get<number>(["pageviews", "projects", slug].join(":"))) ?? 0
		: 0;

	return (
		<div className="bg-zinc-50 min-h-screen">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{
					__html: jsonLdScript([
						projectSchema({
							slug: project.slug,
							title: project.title,
							description: project.description,
							date: project.date,
							technologies: (project.languages ?? []).map((id) => facet("lang", id)?.name ?? id),
							keywords: [
								...(project.frameworks ?? []).map((id) => facet("fw", id)?.name ?? id),
								...(project.architectures ?? []).map((id) => facet("arch", id)?.name ?? id),
							],
							repository: project.repository
								? `https://github.com/${project.repository}`
								: undefined,
							demo: project.url,
						}),
						breadcrumbSchema([
							{ name: "Home", href: "/" },
							{ name: "Projects", href: "/projects" },
							{ name: project.title, href: `/projects/${project.slug}` },
						]),
					]),
				}}
			/>
			<Header project={project} views={views} />
			<ReportView slug={project.slug} />

			<article className="px-4 py-12 mx-auto prose prose-zinc prose-quoteless">
				<Mdx code={project.body.code} />
			</article>
		</div>
	);
}
