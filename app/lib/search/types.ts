// Shared search contract. One document shape feeds three consumers:
//   1. /search-index.json (client lexical index, MiniSearch)
//   2. scripts/search-ingest.mjs (chunks + embeddings into Postgres)
//   3. /api/search (semantic + full-text ranking from Postgres)
// The id is the canonical key used to merge results from both layers, so a
// page never appears twice in a result list.

export type SearchDocType = "project" | "post" | "page";

export type SearchSection = {
	/** Heading the text sits under, or null for the intro before any heading. */
	heading: string | null;
	/** The heading's id on the rendered page (rehype-slug), for /url#anchor links. */
	anchor: string | null;
	text: string;
};

export type SearchDoc = {
	/** `${type}:${slug}` — stable across builds, used for dedupe. */
	id: string;
	type: SearchDocType;
	slug: string;
	url: string;
	title: string;
	description: string;
	/** ISO date, when the content has one. */
	date: string | null;
	tags: string[];
	sections: SearchSection[];
};

export type SearchIndexPayload = {
	version: 1;
	docs: SearchDoc[];
};

/** Response of GET /api/search. `semantic: false` means "keep lexical only". */
export type SemanticResponse =
	| {
			semantic: true;
			results: { id: string; score: number }[];
	  }
	| {
			semantic: false;
			reason: "not_configured" | "rate_limited" | "invalid" | "error";
			results: [];
	  };
