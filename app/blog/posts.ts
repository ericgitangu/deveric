import { allPosts } from "contentlayer/generated";
import { POSTS_PAGE_SIZE, pageCount } from "@/lib/pagination";

// Published posts, newest first. Single source for the index, post pages,
// RSS feed and sitemap so they never disagree.
export const publishedPosts = allPosts
	.filter((p) => p.published)
	.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

export function formatDate(date: string): string {
	return new Intl.DateTimeFormat("en-US", {
		dateStyle: "medium",
		timeZone: "UTC",
	}).format(new Date(date));
}

/** Number of blog index pages (page 1 is /blog, pages 2+ are /blog/page/N). */
export function postPageCount(): number {
	return pageCount(publishedPosts.length, POSTS_PAGE_SIZE);
}
