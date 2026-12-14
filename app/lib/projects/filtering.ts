// Pure filter logic for /projects, shared by the client filter bar and tests.
//
// Semantics: within one group (languages, frameworks, architecture) tags are
// OR'd, so "Rust or Go". Across groups they are AND'd, so "Rust or Go, and
// serverless". A facet's count is how many projects would match if it were
// toggled on alone in its group, given the selections in the other groups, so
// the numbers say what that tag adds.
//
// URL shape: ?lang=rust,go&fw=nextjs&arch=serverless, next to the search's ?q=.
// Kept free of imports so it runs under `node --experimental-strip-types`.

export type Group = "lang" | "fw" | "arch";

export const GROUP_KEYS: readonly Group[] = ["lang", "fw", "arch"];

export type Selection = Record<Group, string[]>;

/** A project as the filter sees it: its slug and "group:id" tag keys. */
export type Filterable = { slug: string; tags: readonly string[] };

export function emptySelection(): Selection {
	return { lang: [], fw: [], arch: [] };
}

export function isEmpty(sel: Selection): boolean {
	return GROUP_KEYS.every((g) => sel[g].length === 0);
}

export function selectedCount(sel: Selection): number {
	return GROUP_KEYS.reduce((n, g) => n + sel[g].length, 0);
}

/**
 * Reads lang/fw/arch from a query string. Unknown ids are dropped (an old or
 * mistyped link still opens the page, just less filtered), duplicates are
 * removed, and order follows the vocabulary so URLs stay canonical.
 */
export function parseSelection(
	params: URLSearchParams,
	known: (group: Group, id: string) => boolean,
	order?: (group: Group, id: string) => number,
): Selection {
	const sel = emptySelection();
	for (const g of GROUP_KEYS) {
		const raw = params.get(g);
		if (!raw) continue;
		const ids = new Set<string>();
		for (const part of raw.split(",")) {
			const id = part.trim().toLowerCase();
			if (id && known(g, id)) ids.add(id);
		}
		sel[g] = sortIds(g, [...ids], order);
	}
	return sel;
}

/** Writes the selection into params (mutating), removing empty groups. */
export function writeSelection(params: URLSearchParams, sel: Selection): URLSearchParams {
	for (const g of GROUP_KEYS) {
		if (sel[g].length) params.set(g, sel[g].join(","));
		else params.delete(g);
	}
	return params;
}

export function toggle(
	sel: Selection,
	group: Group,
	id: string,
	order?: (group: Group, id: string) => number,
): Selection {
	const has = sel[group].includes(id);
	const next = has ? sel[group].filter((x) => x !== id) : [...sel[group], id];
	return { ...sel, [group]: sortIds(group, next, order) };
}

function sortIds(
	group: Group,
	ids: string[],
	order?: (group: Group, id: string) => number,
): string[] {
	if (!order) return ids;
	return [...ids].sort((a, b) => order(group, a) - order(group, b));
}

/** True when the item satisfies every group, optionally ignoring one group. */
export function matches(item: Filterable, sel: Selection, ignore?: Group): boolean {
	for (const g of GROUP_KEYS) {
		if (g === ignore || sel[g].length === 0) continue;
		if (!sel[g].some((id) => item.tags.includes(`${g}:${id}`))) return false;
	}
	return true;
}

export function applySelection<T extends Filterable>(items: readonly T[], sel: Selection): T[] {
	if (isEmpty(sel)) return [...items];
	return items.filter((it) => matches(it, sel));
}

/**
 * For every tag key, how many items would match with that tag selected in its
 * group, holding the other groups' selections fixed.
 */
export function facetCounts(items: readonly Filterable[], sel: Selection): Map<string, number> {
	const counts = new Map<string, number>();
	for (const g of GROUP_KEYS) {
		for (const it of items) {
			if (!matches(it, sel, g)) continue;
			for (const key of it.tags) {
				if (!key.startsWith(`${g}:`)) continue;
				counts.set(key, (counts.get(key) ?? 0) + 1);
			}
		}
	}
	return counts;
}
