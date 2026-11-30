// The palette lives once in the root layout; anything can open it, optionally
// carrying a query over (e.g. "search the whole site" from a list's empty state).
export const OPEN_SITE_SEARCH = "site-search:open";

export type OpenSiteSearchDetail = { query?: string };

export function openSiteSearch(detail: OpenSiteSearchDetail = {}): void {
	window.dispatchEvent(new CustomEvent<OpenSiteSearchDetail>(OPEN_SITE_SEARCH, { detail }));
}
