import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SITE_NAME, pageMetadata } from "@/lib/seo";
import { parsePageParam, staticPageParams } from "@/lib/pagination";
import { BlogListing } from "../../listing";
import { postPageCount } from "../../posts";

// /blog/page/2 … /blog/page/N, generated at build. Any other number 404s.
// Page 1 is /blog itself (next.config.mjs redirects /blog/page/1 there).
export const dynamicParams = false;

type Props = { params: { page: string } };

export function generateStaticParams() {
	return staticPageParams(postPageCount());
}

export function generateMetadata({ params }: Props): Metadata {
	const count = postPageCount();
	const page = parsePageParam(params.page, count);
	if (page === null) return {};
	return pageMetadata({
		// The blog layout sets a plain-string title, so the root "%s · Eric
		// Gitangu" template does not reach here; carry the site name (absolute).
		title: `Engineering blog, page ${page} of ${count} · ${SITE_NAME}`,
		description:
			"Daily engineering notes by Eric Gitangu: real problems from diagnosis to production across architecture, payment integrations, security and delivery pipelines.",
		path: `/blog/page/${page}`,
	});
}

export default function BlogPageN({ params }: Props) {
	const page = parsePageParam(params.page, postPageCount());
	if (page === null) notFound();
	return <BlogListing page={page} />;
}
