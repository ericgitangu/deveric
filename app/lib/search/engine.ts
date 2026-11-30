import MiniSearch, { type SearchResult } from "minisearch";
import type {
	SearchDoc,
	SearchDocType,
	SearchIndexPayload,
	SemanticResponse,
} from "./types";

// Client-side search engine. Two layers, merged by document id:
//   lexical  — MiniSearch over /search-index.json, in memory, synchronous,
//              prefix + typo tolerant. Answers on every keystroke.
//   semantic — GET /api/search (Postgres: pgvector + full-text, fused with
//              reciprocal rank fusion). Debounced, abortable, optional: any
//              failure or `semantic: false` leaves the lexical results as is.

export type SearchScope = SearchDocType | "all";

export type SearchHit = {
	doc: SearchDoc;
	/** Lexical query terms that matched, for highlighting. */
	terms: string[];
	/** Excerpt around the first body match, or null when the match is in the title/description. */
	snippet: string | null;
	/** Index into doc.sections of the section holding that excerpt. */
	section: number | null;
	/** "related" = found only by meaning, not by the words typed. */
	kind: "match" | "related";
};

type IndexedDoc = {
	id: string;
	type: SearchDocType;
	title: string;
	description: string;
	tags: string;
	headings: string;
	body: string;
};

export type Engine = {
	docs: Map<string, SearchDoc>;
	lexical: (query: string, scope: SearchScope, limit: number) => SearchHit[];
};

/** English function words; deliberately excludes tech words such as "go". */
const STOP_WORDS = new Set(
	(
		"a an and are as at be been being but by can could did do does for from had has have how i if in " +
		"into is it its me my no not of on or our so than that the their them then there these they this " +
		"those to too was we were what when where which while who why will with would you your"
	).split(" "),
);

let enginePromise: Promise<Engine> | null = null;

/** Fetches the index once per page load; later calls share the same promise. */
export function loadEngine(): Promise<Engine> {
	if (!enginePromise) {
		enginePromise = fetch("/search-index.json")
			.then((res) => {
				if (!res.ok) throw new Error(`GET /search-index.json answered ${res.status}`);
				return res.json() as Promise<SearchIndexPayload>;
			})
			.then(buildEngine)
			.catch((err: unknown) => {
				// Let the next focus retry instead of caching the failure.
				enginePromise = null;
				throw err;
			});
	}
	return enginePromise;
}

function buildEngine(payload: SearchIndexPayload): Engine {
	const docs = new Map(payload.docs.map((d) => [d.id, d]));
	const mini = new MiniSearch<IndexedDoc>({
		idField: "id",
		fields: ["title", "description", "tags", "headings", "body"],
		storeFields: ["type"],
		// Same rule at index and query time: lowercase, and drop one-letter
		// terms and English function words. Without this a question such as
		// "how do you stop a payment…" prefix-matched every word starting
		// with "a", "do" or "you" (observed in the palette).
		processTerm: (term) => {
			const t = term.toLowerCase();
			return t.length < 2 || STOP_WORDS.has(t) ? null : t;
		},
		searchOptions: {
			boost: { title: 4, tags: 3, description: 2, headings: 1.5, body: 1 },
			// Prefix only from 3 letters: "kaf" finds Kafka, "ai" stays exact.
			prefix: (term) => term.length >= 3,
			// Typo tolerance only for longer words: "kafak" finds Kafka, but
			// "go" must not fuzz into "to".
			fuzzy: (term) => (term.length > 4 ? 0.2 : false),
		},
	});
	mini.addAll(
		payload.docs.map((d) => ({
			id: d.id,
			type: d.type,
			title: d.title,
			description: d.description,
			tags: d.tags.join(" "),
			headings: d.sections.map((s) => s.heading ?? "").join(" "),
			body: d.sections.map((s) => s.text).join(" "),
		})),
	);

	const lexical = (query: string, scope: SearchScope, limit: number): SearchHit[] => {
		const q = query.trim();
		if (q.length === 0) return [];
		const filter =
			scope === "all" ? undefined : (r: SearchResult) => r.type === scope;
		// All words must match first; only if that finds nothing, any word may.
		let results = mini.search(q, { combineWith: "AND", filter });
		if (results.length === 0) results = mini.search(q, { combineWith: "OR", filter });
		return results.slice(0, limit).flatMap((r) => {
			const doc = docs.get(String(r.id));
			if (!doc) return [];
			const at = snippetFor(doc, r.terms);
			return [{ doc, terms: r.terms, snippet: at?.snippet ?? null, section: at?.section ?? null, kind: "match" as const }];
		});
	};

	return { docs, lexical };
}

/** ~160 characters of body text around the first matched term, and its section. */
function snippetFor(
	doc: SearchDoc,
	terms: string[],
): { snippet: string; section: number } | null {
	// Whole words only, as in Highlight: a term inside a longer word is no match.
	const wordRes = terms.map((t) => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i"));
	const inHeader = (s: string) => wordRes.some((re) => re.test(s));
	if (inHeader(doc.title) || inHeader(doc.description)) return null;
	for (const [index, section] of doc.sections.entries()) {
		const at = wordRes
			.map((re) => re.exec(section.text)?.index ?? -1)
			.filter((i) => i >= 0)
			.sort((a, b) => a - b)[0];
		if (at === undefined) continue;
		// Short lead-in so the match survives single-line truncation in the
		// palette; both ends snap to whole words.
		let start = Math.max(0, at - 24);
		if (start > 0) start = section.text.indexOf(" ", start) + 1 || start;
		if (start > at) start = at;
		let end = Math.min(section.text.length, at + 140);
		if (end < section.text.length) {
			const space = section.text.lastIndexOf(" ", end);
			if (space > at) end = space;
		}
		const body = section.text.slice(start, end).trim();
		return {
			snippet: `${start > 0 ? "…" : ""}${body}${end < section.text.length ? "…" : ""}`,
			section: index,
		};
	}
	return null;
}

/**
 * Semantic layer. Resolves to null when the server has no semantic answer
 * (not configured, rate limited, error, aborted) — callers keep lexical.
 */
export async function fetchSemantic(
	query: string,
	scope: SearchScope,
	signal: AbortSignal,
): Promise<{ id: string; score: number }[] | null> {
	const params = new URLSearchParams({ q: query.trim(), type: scope });
	try {
		const res = await fetch(`/api/search?${params.toString()}`, { signal });
		if (!res.ok) return null;
		const body = (await res.json()) as SemanticResponse;
		return body.semantic ? body.results : null;
	} catch {
		// AbortError on the next keystroke, or offline: lexical stays on screen.
		return null;
	}
}

const RRF_K = 60;

/**
 * Merges lexical hits with semantic ids by reciprocal rank fusion. Documents
 * both layers found rise to the top of "match"; documents only the semantic
 * layer found are returned separately as "related" so the UI can say why
 * they are there.
 */
export function mergeResults(
	engine: Engine,
	lexical: SearchHit[],
	semantic: { id: string; score: number }[] | null,
	relatedLimit: number,
): { matches: SearchHit[]; related: SearchHit[] } {
	if (!semantic || semantic.length === 0) return { matches: lexical, related: [] };
	const semanticRank = new Map(semantic.map((s, i) => [s.id, i + 1]));
	const fused = lexical
		.map((hit, i) => {
			const sr = semanticRank.get(hit.doc.id);
			const score = 1 / (RRF_K + i + 1) + (sr ? 1 / (RRF_K + sr) : 0);
			return { hit, score };
		})
		.sort((a, b) => b.score - a.score)
		.map((x) => x.hit);
	const lexicalIds = new Set(lexical.map((h) => h.doc.id));
	const related = semantic
		.filter((s) => !lexicalIds.has(s.id))
		.flatMap((s) => {
			const doc = engine.docs.get(s.id);
			return doc ? [{ doc, terms: [], snippet: null, section: null, kind: "related" as const }] : [];
		})
		.slice(0, relatedLimit);
	return { matches: fused, related };
}
