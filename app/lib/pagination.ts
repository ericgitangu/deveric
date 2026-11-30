// Path-based pagination (/projects/page/2, /blog/page/2) so every page is a
// static, crawlable URL with its own canonical. `?page=` would force dynamic
// rendering in the App Router and hide pages 2+ from the static build.

export const PROJECTS_PAGE_SIZE = 12;
export const POSTS_PAGE_SIZE = 10;

export function pageCount(total: number, size: number): number {
	return Math.max(1, Math.ceil(total / size));
}

export function pageSlice<T>(items: readonly T[], page: number, size: number): T[] {
	const start = (page - 1) * size;
	return items.slice(start, start + size);
}

export function pageHref(basePath: string, page: number): string {
	return page <= 1 ? basePath : `${basePath}/page/${page}`;
}

/** Route params → a page number in [2, count], or null for anything else. */
export function parsePageParam(raw: string, count: number): number | null {
	if (!/^\d+$/.test(raw)) return null;
	const n = Number(raw);
	return n >= 2 && n <= count ? n : null;
}

/** generateStaticParams for pages 2..count (page 1 lives at the base path). */
export function staticPageParams(count: number): { page: string }[] {
	return Array.from({ length: Math.max(0, count - 1) }, (_, i) => ({ page: String(i + 2) }));
}
