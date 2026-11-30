# ADR 0001: Site search, list search and pagination

**Date:** 2026-11-30. **Status:** Accepted; lexical layer and pagination implemented; semantic layer implemented and provisioned with a self-hosted embedding model instead of AI Gateway (see Addendum 2, which supersedes the AI Gateway details below).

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
- **Semantic.** *(Embedding part superseded by Addendum 2: the query is embedded by a self-hosted model, 384 dimensions.)* `GET /api/search` embeds the query through Vercel AI Gateway (`openai/text-embedding-3-small`, 512 dimensions) and runs one SQL statement on Neon: full-text rank (`websearch_to_tsquery`, weights A/B/C for title/heading/body) and cosine distance, fused by RRF (k = 60), best chunk per document. Query embeddings are cached in Upstash for 7 days; responses are CDN-cached for 10 minutes. It is limited to 30 requests per minute per IP.
- **Merge in the browser.** Lexical hits are re-ranked by RRF with the semantic ranks. Documents only the semantic layer found are shown separately as "Related by topic", so visitors can tell why they are there.
- **Two entry points, one engine.** `ListSearch` searches one type (all pages of it, not just the current one) and keeps the query in `?q=`, written with `history.replaceState` (not `useSearchParams`, which would client-render the static list). `CommandPalette` is a native `<dialog>` in the root layout, opened by ⌘K / Ctrl+K or the nav search button.
- **Pagination.** Path-based static pages, `/projects/page/N` (12 per page) and `/blog/page/N` (10 per page), each with its own canonical URL, plain prev/next links and a sitemap entry. `/…/page/1` redirects to the listing.

## Trade-offs accepted

- **Ingestion is a manual step.** `pnpm search:ingest` runs after a deploy that changes content. It never runs in the Vercel build, so a build cannot fail on the database or the gateway. Until it runs, new content is found by lexical search only.
- **First search after idle is slower.** The Neon free tier scales to zero after 5 minutes, and waking takes a few hundred ms. The lexical results are already on screen, so only the related results wait.
- *(Superseded by Addendum 2: tuned to 0.40 on real data.)* **The vector distance cutoff is a starting guess.** `MAX_VECTOR_DISTANCE = 0.7` in `app/lib/search/semantic.ts` has not been tuned against real queries yet.
- **The rate limiter fails open if Redis is down.** Search keeps working while the cost guard is off. Each embedding costs about $0.000001, and repeated queries hit the cache.
- **The index file grows with the content.** It holds the full text of every post. Today that is about 43k words, which the browser fetches once on the first search. Past roughly 200k words, ship a prebuilt serialized index or move body text to the server.

## Setup (once)

*(Superseded by Addendum 2, which records the setup that was actually done.)*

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

## Addendum (2026-11-30): palette design and keyboard map

**Design.** The palette borrows the site's own vocabulary rather than a generic command-bar kit.
- **The query is a headline.** Typed text is set in Cal Sans at display size. When empty, an outlined "Search" placeholder echoes the outlined page titles.
- **Blue means "you are here", nothing else.** The active row carries a blue radial spotlight, the same treatment the project cards use for the pointer, and it glides between rows. Matched words and the section holding a match are the only other blue.
- **Preview before the click (desktop).** The preview shows the active result's kind, date, summary and sections. Each section links to the rendered heading id; the corpus slugs headings with `github-slugger@2.0.0`, the version `rehype-slug` uses, and all 459 anchors were checked against the rendered pages. The section holding the match is marked.
- **Keys are taught where they're used.** Go-to rows show their `G` chord; the footer legend changes with focus; `?` opens the full sheet; pressing `G` shows a small "Go to…" hint.
- **Actions sit beside pages:** copy email address, interactive résumé, GitHub, LinkedIn, RSS.
- **Mobile is one column.** No preview, no legend, no keycaps, and a visible Close button.
- **Motion:** a 140 ms open fade and the spotlight glide. Both are off under `prefers-reduced-motion`.

**Keyboard map.**

| Where | Keys | Does |
|---|---|---|
| Anywhere | ⌘K / Ctrl K | Open or close search |
| Anywhere (not typing) | `/` | Open search |
| Anywhere (not typing) | `?` | Open search on the shortcut sheet |
| Anywhere (not typing) | `G` then `H` `A` `P` `B` `J` `C` `F` | Go to Home, About, Projects, Blog, Journal, Contact, Fun |
| Search | ↑ ↓ | Move |
| Search | Enter / ⌘ or Ctrl Enter | Open / open in a new tab (palette stays open) |
| Search | → / ← | Into / out of the active result's sections; Enter jumps to the section |
| Search | Tab / Shift Tab | Next / previous scope: All, Projects, Posts, Pages |
| Search | Esc | Back out of sections, then clear the query, then close |

**Trade-offs.**
- **Tab inside the search box cycles scope instead of moving focus.** Esc always closes, and the scope chips are also buttons.
- **The copy action falls back to the deprecated `document.execCommand("copy")`.** In-app browsers that deny clipboard-write (observed in the desktop app's browser pane) still allow it during a key press.
- **Certifications has no `G` chord.** No letter was obvious.
- **Cache headers.** `/search-index.json` and `/api/search` use `must-revalidate`. With `stale-while-revalidate` browsers served the previous build's index once after a rebuild; this was observed locally.

## Addendum 2 (2026-11-30): self-hosted embeddings, provisioning

**Why the change.** AI Gateway refused every request (`403 customer_verification_required`) until a credit card is on file, even for its free credits. The owner's rule is free tiers only and no AI Gateway spend, so the embedding source became a self-hosted open model. No embedding request ever succeeded through the gateway; the team's credit balance stayed $0 with $0 used.

**Embedder** (`app/lib/search/embedder.mjs`, plain ESM shared by `/api/search` and the ingest script):
- **Model:** `BAAI/bge-small-en-v1.5` (MIT), the quantized ONNX export `Xenova/bge-small-en-v1.5` at pinned revision `ea104dac…`, 384 dimensions. Pooling is CLS then L2 normalisation, as BGE specifies. Queries get BGE's retrieval instruction; passages get none.
- **Runtime:** `onnxruntime-web` 1.31.1 with WASM and one thread, plus `@huggingface/tokenizers` 0.2.0 (pure JS). The full `@huggingface/transformers` was rejected because it pulls `onnxruntime-node` (293 MB unpacked) and `sharp`, which would exceed Vercel's 250 MB function limit.
- **Supply chain:** every model file is checked against a pinned SHA-256 before use.
- **Correctness checks:** the tokenizer gives BERT's canonical ids (`Hello World` → `[101, 7592, 2088, 102]`). For "how do you stop a payment from being charged twice", the double-debit ledger passage scored 0.637, the outbox passage 0.541, and the snake game 0.405.
- **Speed:** a warm query embedding takes about 20 ms.

**Bundling.** `scripts/fetch-search-model.mjs` runs before `next build`:
- It writes the model to `.search-model/<revision>/` (gitignored) and copies onnxruntime-web's `ort-wasm-simd-threaded.{mjs,wasm}` beside it.
- The copy exists because a local `vercel build` showed the function lacked the WASM glue, so a replica of the bundle failed with `ERR_MODULE_NOT_FOUND`. `outputFileTracingIncludes` globs into pnpm's `node_modules` did not take effect.
- With the copy, the `/api/search` function is 60.4 MB (it is grouped with other routes) and a replica of its exact files runs inference.
- If Hugging Face is down at build time, the build still passes and the function downloads and verifies the model on first use.

**Provisioned.**
- **Neon project** `deveric-search` (`winter-king-00187532`) in **aws-us-east-1**, not the eu-central-1 default.
  - Reason: `x-vercel-id` on the live site shows functions in `iad1`, and the project's Upstash Redis is also us-east-1. One database round trip per search stays in-region.
  - Postgres 18 with pgvector 0.8.7. Table `search_chunks` has `vector(384)`, no ANN index.
- **Read-only role** `search_reader`, created in SQL so it is not a member of `neon_superuser`. Verified: SELECT works; INSERT is denied.
- **Secrets in the owner's macOS Keychain:**
  - `deveric-search-reader-db-url` (pooled host)
  - `deveric-search-owner-db-url` (ingest only)
  - `deveric-ai-gateway-key` (unused, see below)

  The same values are in the main checkout's gitignored `.env`.
- **Vercel `deveric-io`:** `SEARCH_DATABASE_URL` as a **Sensitive** variable for Production and Preview. The owner URL and the AI Gateway key are not on Vercel.
- **Ingested:** 72 documents became 556 chunks in 168 s, all embedded on this machine. A second run took 2 s with `new=0 unchanged=556 deleted=0`.

**Tuning** (`MAX_VECTOR_DISTANCE = 0.40`), measured over the 556 chunks:
- On-topic queries put their best document at a cosine distance of 0.18–0.27:
  - payment charged twice → the stalled-charge post, 0.224
  - event-driven lending → LendStream, 0.220
  - multi-agent LLM research → SwarmBench, 0.240
  - a deploy goes wrong → the rollback post, 0.266
- Plausible related documents reach about 0.38.
- Off-topic queries ("banana bread recipe", "football world cup results") bottom out at 0.437 or more and now return nothing.

**Latency** (local `next start` on this machine, real Neon): about 2.1 s for the first query on a cold process (model load), and about 315 ms warm, mostly the round trip from the test machine to us-east-1. Not measured on Vercel yet.

**Also fixed in this pass:**
- **Redis timeouts.** The Upstash client retried for about 25 s when Redis was unavailable (observed with no credentials), so every search took 25 s. Redis calls in `/api/search` are now skipped when Redis isn't configured and capped at 250 ms otherwise.
- **Lexical search** drops English stopwords and one-letter terms, prefix-matches only from 3 letters, and highlights whole words. Before this, a question such as "how do you stop a payment…" marked "an" inside "Gitangu".

**Running ingest** after content changes (from a checkout of the branch):

```bash
SEARCH_INGEST_DATABASE_URL="$(security find-generic-password -a deveric -s deveric-search-owner-db-url -w)" pnpm search:ingest
```

**Trade-offs and open items**
- **Unverified on Vercel.** The live function has not run this code yet (it needs a deploy). The bundle contents and size were verified with `vercel build` and a replica, not on Vercel's runtime.
- **First query on a cold function** loads the 34 MB model, about 2 s locally. Keyword results show instantly regardless.
- **Function CPU.** Embedding uses about 20 ms of function CPU per uncached query, with a rate limit of 30 per minute per IP.
- **Unused AI Gateway key.** "deveric-io site search (embeddings)" (no expiry, $5/month budget) can't be used without a card. The owner can revoke it in the Vercel dashboard (AI Gateway → API keys).

## Addendum 3 (30 Nov 2026): automatic ingest

**Problem.** Ingest was manual, so semantic search lagged behind published content. This replaces the "Ingestion is a manual step" decision above.

**Options.** (1) A GitHub Action after each deploy: runs once the site is live and keeps the write credential off Vercel, but the account has a billing block on Actions. (2) A step after `next build` on Vercel: no Actions needed. (3) A scheduled job on one Mac: only runs while it is awake.

**Decision.** Option 1 is primary (`.github/workflows/search-ingest.yml`, owner's choice; payment pending). Option 2 is the fallback (`scripts/search-ingest-build.mjs`): it runs only when `VERCEL_ENV=production` and `SEARCH_WRITER_DATABASE_URL` is set, reads the index that build just rendered, and always exits 0. Ingest is idempotent, so running both is safe.

**Trade-offs accepted.**
- Both paths use `search_writer`, which can select, insert and delete rows of `search_chunks` and nothing else. The owner URL goes to neither GitHub nor Vercel.
- While the fallback is on, the write credential is also on Vercel (Sensitive, production only).
- The fallback changes the index shortly before the new deployment is promoted. If promotion fails, the index is ahead of the site until the next ingest.
- A failed fallback ingest only logs a warning in the build log.
- An instant rollback does not rebuild: run the workflow, or `pnpm search:ingest`, by hand.
- Overlapping fallback builds are not locked against each other; the Action cancels an older run.
- A source with less than half the stored chunks is refused (`--allow-shrink` overrides).

**Review trigger.** The Action has ingested reliably after billing is restored: remove the Vercel variable.
