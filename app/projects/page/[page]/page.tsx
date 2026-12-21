import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { parsePageParam, staticPageParams } from "@/lib/pagination";
import { ProjectsListing } from "../../listing";
import { projectPageCount } from "../../order";

// /projects/page/2 … /projects/page/N. Static, revalidated like page 1 for
// the view counts; any other number 404s (dynamicParams = false). Page 1 is
// /projects itself (next.config.mjs redirects /projects/page/1 there).
// force-static for the same reason as /projects/[slug]: the Redis view-count
// read is a no-store fetch, which otherwise turns this route into a
// per-request render and makes `revalidate` a no-op (x-vercel-cache MISS,
// Cache-Control: private, no-store on every visit).
export const dynamic = "force-static";
export const revalidate = 600;
export const dynamicParams = false;

// Next 15: params is a Promise in pages and generateMetadata.
type Props = { params: Promise<{ page: string }> };

export function generateStaticParams() {
	return staticPageParams(projectPageCount());
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const count = projectPageCount();
	const page = parsePageParam((await params).page, count);
	if (page === null) return {};
	return pageMetadata({
		title: `Projects, page ${page} of ${count}`,
		description:
			"Production projects by Eric Gitangu across Rust, Go, TypeScript, Python, .NET and Java — fintech and core banking, AI/ML, distributed systems and developer tooling.",
		path: `/projects/page/${page}`,
	});
}

export default async function ProjectsPageN({ params }: Props) {
	const page = parsePageParam((await params).page, projectPageCount());
	if (page === null) notFound();
	// Called, not <ProjectsListing />: see app/projects/page.tsx.
	return ProjectsListing({ page });
}
