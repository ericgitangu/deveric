"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
	type Engine,
	type SearchHit,
	type SearchScope,
	fetchSemantic,
	loadEngine,
	mergeResults,
} from "@/lib/search/engine";
import type { SearchDoc } from "@/lib/search/types";

const SEMANTIC_MIN_CHARS = 3;
const SEMANTIC_DEBOUNCE_MS = 300;

type Status = "idle" | "loading" | "ready" | "error";

export type SiteSearch = {
	query: string;
	setQuery: (q: string) => void;
	/** Start loading the index (call on focus so the first keystroke is instant). */
	prepare: () => void;
	status: Status;
	active: boolean;
	matches: SearchHit[];
	related: SearchHit[];
	/** True while the semantic layer has not answered for the current query. */
	relatedPending: boolean;
	/** A document from the loaded index by id (undefined until it loads). */
	getDoc: (id: string) => SearchDoc | undefined;
};

export function useSiteSearch(
	scope: SearchScope,
	{ limit = 30, relatedLimit = 5 }: { limit?: number; relatedLimit?: number } = {},
): SiteSearch {
	const [query, setQuery] = useState("");
	const [engine, setEngine] = useState<Engine | null>(null);
	const [status, setStatus] = useState<Status>("idle");
	const [semantic, setSemantic] = useState<{
		query: string;
		results: { id: string; score: number }[] | null;
	} | null>(null);

	const prepare = useCallback(() => {
		if (status === "loading" || status === "ready") return;
		setStatus("loading");
		loadEngine()
			.then((e) => {
				setEngine(e);
				setStatus("ready");
			})
			.catch(() => setStatus("error"));
	}, [status]);

	// A query can arrive without a focus event (?q= in the URL, palette handoff).
	useEffect(() => {
		if (query.trim().length > 0) prepare();
	}, [query, prepare]);

	const trimmed = query.trim();

	const lexical = useMemo(
		() => (engine ? engine.lexical(trimmed, scope, limit) : []),
		[engine, trimmed, scope, limit],
	);

	useEffect(() => {
		if (!engine || trimmed.length < SEMANTIC_MIN_CHARS) return;
		const ctrl = new AbortController();
		const timer = setTimeout(() => {
			fetchSemantic(trimmed, scope, ctrl.signal).then((results) => {
				if (!ctrl.signal.aborted) setSemantic({ query: trimmed, results });
			});
		}, SEMANTIC_DEBOUNCE_MS);
		return () => {
			clearTimeout(timer);
			ctrl.abort();
		};
	}, [engine, trimmed, scope]);

	const getDoc = useCallback((id: string) => engine?.docs.get(id), [engine]);

	const { matches, related } = useMemo(() => {
		if (!engine) return { matches: [], related: [] };
		// Ignore a semantic answer that belongs to an earlier query.
		const current = semantic && semantic.query === trimmed ? semantic.results : null;
		return mergeResults(engine, lexical, current, relatedLimit);
	}, [engine, lexical, semantic, trimmed, relatedLimit]);

	return {
		query,
		setQuery,
		prepare,
		status,
		active: trimmed.length > 0,
		matches,
		related,
		relatedPending:
			engine !== null &&
			trimmed.length >= SEMANTIC_MIN_CHARS &&
			semantic?.query !== trimmed,
		getDoc,
	};
}
