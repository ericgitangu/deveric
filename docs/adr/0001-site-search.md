# ADR 0001: Site search, list search and pagination

**Date:** 2026-11-30. **Status:** Accepted; lexical layer and pagination implemented; semantic layer implemented, switched on once the env vars below exist.

## Problem

The blog (17 published posts, about one new post a day) and projects (55) are single long lists with no search. Visitors who want "the Kafka one" or "anything about payments" scroll. We want search inside each list, one search across the whole site, and pagination that stays crawlable.

## Constraints

- Next.js 13.5 App Router on Vercel. Listing pages are static or ISR (`/projects` revalidates every 60s for view counts).
- All content is known at build time (Contentlayer MDX). There are no private or per-user records.
- Scale-to-zero only. No always-on compute or database.
- Phone visitors: nothing large downloads before someone searches.

## Options

1. **Lexical only (MiniSearch in the browser).** Instant, free, no backend. Misses paraphrases: "money correctness" finds nothing unless those words appear.
2. **Hybrid: MiniSearch in the browser + Postgres (pgvector and full-text) on the server, fused by reciprocal rank fusion.** Instant lexical results, then meaning-based results a few hundred ms later. Needs Neon and an embeddings key. Every failure falls back to option 1.
3. **Embedding model in the browser** (the Moovn admin design, ADR-0077 there). Needs no server, but downloads a 6–15 MB model to every searcher. Moovn never switched its vectors on (`hasVectors: false` in both SPAs), so it is unproven in practice.

## Decision

Option 2.

- **One corpus.** `app/lib/search/corpus.ts` builds documents (published projects, published posts, fixed pages) split into heading sections. `/search-index.json` serves them as one static file. The browser and the ingest script both read it, so both layers index the same text.
- **Lexical.** The browser fetches the index on first focus of a search field and builds MiniSearch in memory: title 4×, tags 3×, description 2×, headings 1.5×, body 1×; prefix matching; typo tolerance for words over 4 letters; all-words first, any-word as fallback.
- **Semantic.** `GET /api/search` embeds the query through Vercel AI Gateway (`openai/text-embedding-3-small`, 512 dimensions) and runs one SQL statement on Neon: full-text rank (`websearch_to_tsquery`, weights A/B/C for title/heading/body) and cosine distance, fused by RRF (k = 60), best chunk per document. Query embeddings are cached in Upstash for 7 days; responses are CDN-cached for 10 minutes. It is limited to 30 requests per minute per IP.
- **Merge in the browser.** Lexical hits are re-ranked by RRF with the semantic ranks. Documents only the semantic layer found are shown separately as "Related by topic", so visitors can tell why they are there.
- **Two entry points, one engine.** `ListSearch` searches one type (all pages of it, not just the current one) and keeps the query in `?q=`, written with `history.replaceState` (not `useSearchParams`, which would client-render the static list). `CommandPalette` is a native `<dialog>` in the root layout, opened by ⌘K / Ctrl+K or the nav search button.
- **Pagination.** Path-based static pages, `/projects/page/N` (12 per page) and `/blog/page/N` (10 per page), each with its own canonical URL, plain prev/next links and a sitemap entry. `/…/page/1` redirects to the listing.

## Trade-offs accepted

- **Ingestion is a manual step.** `pnpm search:ingest` runs after a deploy that changes content. It never runs in the Vercel build, so a build cannot fail on the database or the gateway. Until it runs, new content is found by lexical search only.
- **First search after idle is slower.** The Neon free tier scales to zero after 5 minutes, and waking takes a few hundred ms. The lexical results are already on screen, so only the related results wait.
- **The vector distance cutoff is a starting guess.** `MAX_VECTOR_DISTANCE = 0.7` in `app/lib/search/semantic.ts` has not been tuned against real queries yet.
- **The rate limiter fails open if Redis is down.** Search keeps working while the cost guard is off. Each embedding costs about $0.000001, and repeated queries hit the cache.
- **The index file grows with the content.** It holds the full text of every post. Today that is about 43k words, which the browser fetches once on the first search. Past roughly 200k words, ship a prebuilt serialized index or move body text to the server.

## Setup (once)

1. Create a Neon project in `aws-eu-central-1`, then run `psql "$SEARCH_INGEST_DATABASE_URL" -f db/search-schema.sql`.
2. Create a read-only role `search_reader`, then re-run the schema file. The last block in it grants `SELECT`.
3. Add these to the Vercel project, both marked Sensitive:
   - `SEARCH_DATABASE_URL`: the `search_reader` connection string, pooled host.
   - `AI_GATEWAY_API_KEY`: on Vercel the route falls back to the request's OIDC token when no key is set.
4. Run `pnpm search:ingest` with `SEARCH_INGEST_DATABASE_URL` (owner role, local only) and `AI_GATEWAY_API_KEY`.

## Review trigger

- The corpus passes about 50k chunks: add an HNSW index.
- The index file passes about 1 MB: ship a prebuilt index.
- Related results look noisy or thin in real use: tune `MAX_VECTOR_DISTANCE`.
