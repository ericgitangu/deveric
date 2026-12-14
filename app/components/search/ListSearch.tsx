"use client";

import Link from "next/link";
import React, { useEffect, useId, useMemo, useRef } from "react";
import { Search, X } from "lucide-react";
import { Card } from "@/components/card";
import { useSiteSearch } from "@/hooks/useSiteSearch";
import type { SearchHit } from "@/lib/search/engine";
import { Highlight } from "./Highlight";
import { openSiteSearch } from "./openSiteSearch";
import { ShortcutHint } from "./ShortcutHint";

type Props = {
	scope: "project" | "post";
	/** Plural noun for copy, e.g. "projects". */
	noun: string;
	total: number;
	/** The paginated list. Shown when no query and no filter is active. */
	children: React.ReactNode;
	/** Optional tag filters (the projects page). Results honour both. */
	filter?: ListFilter;
};

export type ListFilter = {
	/** The filter bar, drawn under the search box. `shown` is the set of slugs
	 * the current query returns (before filtering), or null with no query, so
	 * the bar's counts can follow the search. */
	renderBar: (shown: ReadonlySet<string> | null) => React.ReactNode;
	/** True when at least one tag is selected. */
	active: boolean;
	accept: (slug: string) => boolean;
	/** How many items pass the filters, ignoring the query. */
	matching: number;
	/** The filtered list, shown in place of children when there is no query. */
	filtered: React.ReactNode;
	clear: () => void;
};

// Search within one listing (all pages of it, not only the current page).
// The server-rendered list stays in the HTML for crawlers and no-JS readers;
// a query swaps it for results. The query lives in ?q= so a search can be
// shared, written with history.replaceState so the static page never needs
// useSearchParams (which would client-render the whole list in Next 13).
export function ListSearch({ scope, noun, total, children, filter }: Props) {
	const search = useSiteSearch(scope, { limit: 60, relatedLimit: 4 });
	const { query, setQuery, prepare, active, status, matches, related, relatedPending } = search;
	const inputId = useId();
	const inputRef = useRef<HTMLInputElement>(null);
	const hydratedFromUrl = useRef(false);

	useEffect(() => {
		const q = new URLSearchParams(window.location.search).get("q");
		if (q) setQuery(q.slice(0, 200));
		hydratedFromUrl.current = true;
	}, [setQuery]);

	useEffect(() => {
		if (!hydratedFromUrl.current) return;
		const url = new URL(window.location.href);
		const trimmed = query.trim();
		if (trimmed) url.searchParams.set("q", trimmed);
		else url.searchParams.delete("q");
		if (url.href !== window.location.href) {
			// Keep Next's router state; only the URL changes.
			window.history.replaceState(window.history.state, "", url.href);
		}
	}, [query]);

	const loading = active && status !== "ready" && status !== "error";
	const filtering = Boolean(filter?.active);

	// Slugs the query returns, before tag filtering, for the bar's counts.
	const shown = useMemo<ReadonlySet<string> | null>(() => {
		if (!active || status !== "ready") return null;
		return new Set([...matches, ...related].map((h) => h.doc.slug));
	}, [active, status, matches, related]);

	const shownMatches = useMemo(
		() => (filter && filtering ? matches.filter((h) => filter.accept(h.doc.slug)) : matches),
		[filter, filtering, matches],
	);
	const shownRelated = useMemo(
		() => (filter && filtering ? related.filter((h) => filter.accept(h.doc.slug)) : related),
		[filter, filtering, related],
	);
	const count = shownMatches.length;
	const of = filtering && filter ? filter.matching : total;

	return (
		<div>
			<div className="mb-12">
				<div className="max-w-2xl mx-auto">
					<label htmlFor={inputId} className="sr-only">
						Search {noun}
					</label>
					<div className="relative">
						<Search
							className="absolute w-5 h-5 -translate-y-1/2 pointer-events-none left-4 top-1/2 text-zinc-500"
							aria-hidden="true"
						/>
						<input
							ref={inputRef}
							id={inputId}
							type="search"
							inputMode="search"
							autoComplete="off"
							spellCheck={false}
							maxLength={200}
							value={query}
							onFocus={prepare}
							onPointerEnter={prepare}
							onChange={(e) => setQuery(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === "Escape" && query) {
									e.preventDefault();
									setQuery("");
								}
							}}
							placeholder={`Search ${total} ${noun}`}
							className="w-full h-12 pl-12 pr-12 text-base duration-150 border rounded-xl outline-none appearance-none md:pr-40 bg-zinc-900/70 backdrop-blur border-zinc-700 text-zinc-100 placeholder:text-zinc-500 hover:border-zinc-500 focus:border-zinc-400 focus:ring-2 focus:ring-blue-500/40 [&::-webkit-search-cancel-button]:hidden"
						/>
						{query ? (
							<button
								type="button"
								onClick={() => {
									setQuery("");
									inputRef.current?.focus();
								}}
								className="absolute grid w-8 h-8 -translate-y-1/2 rounded-lg right-2 top-1/2 place-items-center text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
								aria-label="Clear search"
							>
								<X className="w-4 h-4" aria-hidden="true" />
							</button>
						) : (
							<button
								type="button"
								onClick={() => openSiteSearch()}
								className="absolute items-center hidden gap-2 px-2 py-1 text-xs -translate-y-1/2 rounded-md md:flex right-3 top-1/2 text-zinc-500 hover:text-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
							>
								Whole site
								<ShortcutHint />
							</button>
						)}
					</div>
				</div>
				{filter ? <div className="max-w-4xl mx-auto mt-4">{filter.renderBar(shown)}</div> : null}
				<p className="max-w-2xl mx-auto mt-3 text-sm text-center text-zinc-500 min-h-[1.25rem]" aria-live="polite">
					{!active
						? filtering && filter
							? `${filter.matching} of ${total} ${noun} fit the filters`
							: ""
						: loading
						  ? "Loading the index…"
						  : status === "error"
						    ? "Search could not load. Check your connection and try again."
						    : count === 0
						      ? shownRelated.length > 0
						        ? `No ${noun} use those words. Related by topic below.`
						        : relatedPending
						          ? `No exact matches. Looking for related ${noun}…`
						          : ""
						      : `${count} of ${of} ${filtering ? `filtered ${noun}` : noun} match`}
				</p>
			</div>

			{!active ? (
				filtering && filter ? filter.filtered : children
			) : status === "ready" ? (
				<div className="max-w-3xl mx-auto">
					{count > 0 ? <ResultList hits={shownMatches} /> : null}
					{shownRelated.length > 0 ? (
						<section className={count > 0 ? "mt-12" : ""} aria-labelledby={`${inputId}-related`}>
							<h2 id={`${inputId}-related`} className="mb-4 text-sm font-medium text-zinc-400">
								Related by topic
							</h2>
							<ResultList hits={shownRelated} />
						</section>
					) : null}
					{count === 0 && shownRelated.length === 0 && !relatedPending ? (
						<div className="py-12 text-center">
							<p className="text-zinc-300">
								No {filtering ? `filtered ${noun}` : noun} mention &ldquo;{query.trim()}&rdquo;.
							</p>
							{filtering && filter ? (
								<p className="mt-2 text-sm text-zinc-500">
									<button
										type="button"
										onClick={filter.clear}
										className="underline rounded text-zinc-200 underline-offset-4 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
									>
										Clear the filters
									</button>{" "}
									to search every {noun.replace(/s$/, "")}.
								</p>
							) : (
							<p className="mt-2 text-sm text-zinc-500">
								Try a shorter or broader word, or{" "}
								<button
									type="button"
									onClick={() => openSiteSearch({ query: query.trim() })}
									className="underline rounded text-zinc-200 underline-offset-4 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
								>
									search the whole site
								</button>
								.
							</p>
							)}
						</div>
					) : null}
				</div>
			) : null}
		</div>
	);
}

function ResultList({ hits }: { hits: SearchHit[] }) {
	return (
		<ul className="grid grid-cols-1 gap-4">
			{hits.map((hit) => (
				<li key={hit.doc.id}>
					<Card>
						<Link href={hit.doc.url} className="block p-4 md:p-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500/60 rounded-xl">
							<article>
								{hit.doc.date ? (
									<time dateTime={hit.doc.date} className="text-xs text-zinc-400">
										{new Intl.DateTimeFormat("en-US", {
											dateStyle: "medium",
											timeZone: "UTC",
										}).format(new Date(hit.doc.date))}
									</time>
								) : null}
								<h3 className="mt-1 text-xl font-medium duration-150 text-zinc-200 group-hover:text-white font-display">
									<Highlight text={hit.doc.title} terms={hit.terms} />
								</h3>
								<p className="mt-2 text-sm duration-150 text-zinc-400 group-hover:text-zinc-200">
									<Highlight text={hit.doc.description} terms={hit.terms} />
								</p>
								{hit.snippet ? (
									<p className="pl-3 mt-3 text-sm border-l text-zinc-500 border-zinc-700">
										<Highlight text={hit.snippet} terms={hit.terms} />
									</p>
								) : null}
							</article>
						</Link>
					</Card>
				</li>
			))}
		</ul>
	);
}
