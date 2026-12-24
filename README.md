<div align="center">
  <a href="https://developer.ericgitangu.com">
    <img src="https://developer.ericgitangu.com/_next/image?url=%2Ffavicon.png&w=96&q=75" style="border-radius: 50%" alt="deveric.io logo"/>
    <h1 align="center">Eric Gitangu: deveric</h1>
  </a>
</div>

<div align="center">

[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![Upstash Redis](https://img.shields.io/badge/Upstash_Redis-00C16E?logo=redis&logoColor=white)](https://upstash.com)
[![Neon Postgres](https://img.shields.io/badge/Neon_Postgres-pgvector-00E599?logo=postgresql&logoColor=white)](https://neon.tech)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-0055FF?logo=framer&logoColor=white)](https://www.framer.com/motion)
[![Contentlayer](https://img.shields.io/badge/Contentlayer-MDX-8B5CF6)](https://www.contentlayer.dev)
[![Vercel Web Analytics](https://img.shields.io/badge/Vercel_Web_Analytics-black?logo=vercel)](https://vercel.com/analytics)
[![Speed Insights](https://img.shields.io/badge/Speed_Insights-black?logo=vercel)](https://vercel.com/docs/speed-insights)
[![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8)](https://developer.ericgitangu.com)
[![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-black?logo=vercel)](https://vercel.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

</div>

My personal website, built with [Next.js 15](https://nextjs.org/), [Tailwind CSS](https://tailwindcss.com/), [Upstash Redis](https://upstash.com?ref=deveric.io), [Contentlayer](https://www.contentlayer.dev/), [Neon Postgres](https://neon.tech) with pgvector for semantic search, and deployed to [Vercel](https://vercel.com/).

---

## Features

- Next.js 15 App Router, Tailwind CSS, TypeScript
- MDX content through Contentlayer
- Upstash Redis for view counts
- Framer Motion animations
- Vercel Web Analytics (pageviews) and Speed Insights (Core Web Vitals)
- Footer page-view history: a bar strip of daily views since 30 Nov 2026, with a scrub readout (pointer, touch, arrow keys)
- Dark mode, responsive layout
- SEO: per-route canonicals and metadata, generated OG images, JSON-LD, sitemap, `noindex` on non-canonical hosts
- Engineering blog with RSS (`/blog/rss.xml`), paginated (`/blog/page/N`)
- Projects, paginated (`/projects/page/N`, 12 per page)
- Site-wide search: a ⌘K / Ctrl K palette (also `/` and the hero search box) over projects, posts, pages and quick actions
- Search inside each list (`/projects`, `/blog`) across every page, with shareable `?q=` links
- Semantic search: results related by meaning, not just matching words (Neon Postgres + pgvector, self-hosted embedding model)
- Keyboard shortcuts: `G` then `H`/`A`/`P`/`B`/`J`/`C`/`F` to jump between pages, `?` for the full list
- Resume request support
- Fun zone: Snake game with a Redis leaderboard, and a Dev Tip carousel
- Virtual business card: QR code, vCard/VCF download, WhatsApp link
- Certifications carousel, filtered by domain
- PWA, installable on iOS and Android

---

## Technical highlights

### Projects: Contentlayer + Redis view counting

Projects are MDX files that Contentlayer compiles at build time into typed `Project` objects. Each project page calls `/api/incr` on load, which runs an atomic `INCR` in Upstash Redis. Content is static; only the counter is dynamic.

The listing is paginated. Page 1 keeps the featured layout, and `/projects/page/N` pages (12 projects each) are statically generated with crawlable prev/next links. The blog index works the same way, at 10 posts per page.

### Footer page-view history

Vercel Hobby keeps 31 days of Web Analytics and has no read API the site can call at runtime. A daily cron, `/api/analytics/snapshot` (00:10 UTC, in `vercel.json`), reads the last three days from the Vercel analytics API and writes them to the Upstash Redis hash `pageviews:site:daily` (one field per UTC date). The footer reads that hash through `unstable_cache` and draws the last 90 days with `PageviewStrip`, a small client component and no chart library. Pages are prerendered, so after storing, the cron calls `revalidateTag("pageviews")` and `revalidatePath("/", "layout")`; without that the footer would stay frozen at build time.

The route answers 401 without `Authorization: Bearer $CRON_SECRET`, and 502 if the Vercel API call fails. `GET /api/analytics/snapshot?backfill=1` re-pulls 30 days and is safe to repeat. The footer renders nothing until the hash has data.

### Certifications

Records live in `app/certifications/data.ts`, one per certificate. A client-side filtered `CertificationCarousel` groups them by domain, so switching domain needs no server round-trip.

### Virtual business card

VCF served at `/eric-gitangu.vcf` (importable by iOS Contacts, Android, Outlook, macOS Contacts). A QR code generated client-side with `qrcode.react` points to the VCF URL, and a second QR code opens WhatsApp. The card is a fixed left-edge tab on desktop and a floating bottom-left pill on mobile.

### Snake game

Canvas rendering on a 20px grid, sized 300-400px depending on the viewport. Input is the arrow keys or `react-swipeable` on mobile. The tick starts at 200ms and drops to a 50ms floor. `useHaptics` fires the Vibration API. On game over, `ZADD` writes the score to the Upstash Redis sorted set `snake:leaderboard`, and the top 10 show beside the game.

### Fun zone

The Snake game, the Dev Tip carousel and `Particles` (a canvas particle system with no library dependencies).

The Dev Tip card (`TipFetcher`, data in `app/data/tips.json` via `/api/tips`) holds 61 tips across payments, distributed systems, Rust, Go, Java/Spring, .NET, AI agents, observability, cloud cost, security and leadership. The card has a fixed height, so the layout does not jump between tips. It has prev/next buttons and swipe, and arrow keys work while the card has focus (scoped so they never steer the snake). It auto-advances every 12 s and pauses on hover, keyboard focus or touch. With reduced motion preferred, it does not auto-advance or animate.

### PWA

`PWAInstallPrompt` captures the `beforeinstallprompt` event to show a custom install prompt. `manifest.json` is generated at build time. The site installs on iOS (Add to Home Screen) and Android.

### SEO and structured data

Schema.org JSON-LD for `Person`, `WebSite`, `ProfilePage`, `BreadcrumbList`, `ItemList`, `AboutPage`. Open Graph and Twitter tags come from per-page `generateMetadata`, with no third-party SEO library. Every route sets its own canonical. Paginated listings get their own canonical URLs and stay out of the sitemap, and `/…/page/1` redirects to the listing. `robots.txt` and `sitemap.xml` are static files built from the canonical address. Hosts other than `developer.ericgitangu.com` (for example `*.vercel.app`) send `X-Robots-Tag: noindex`.

### Search: keyword results first, then results by meaning

One corpus feeds every search. `app/lib/search/corpus.ts` turns published projects, posts and the fixed pages into documents split by heading, served as a static `/search-index.json`.

- **Keyword (in the browser).** The index loads on first focus of a search box, and [MiniSearch](https://github.com/lucaong/minisearch) searches it in memory on every keystroke. It does prefix and typo-tolerant matching, weights title above tags, description, headings and body, drops English stopwords, and highlights whole words.
- **Semantic (on the server).** `GET /api/search` embeds the query with a self-hosted model (`bge-small-en-v1.5`, via `onnxruntime-web` WASM and Tokenizers.js). There is no paid API, and queries never leave the site's own function. It then ranks chunks in Neon Postgres by full-text rank and pgvector distance, fused with reciprocal rank fusion. Results found only by meaning appear as "Related by topic". Any failure leaves the keyword results in place.
- **Palette (⌘K).** A preview pane shows the selected result's sections; → moves into them and Enter opens that exact heading. Tab switches scope; quick actions include copying the email address. The palette is a native `<dialog>` and an accessible combobox.
- **List search.** `/projects` and `/blog` search every page of their list. The server-rendered list stays in the HTML for crawlers.

Design, measurements and trade-offs: [`docs/adr/0001-site-search.md`](docs/adr/0001-site-search.md).

**Keyboard shortcuts**

| Where | Keys | Does |
|---|---|---|
| Any page | ⌘K / Ctrl K, or `/` | Open search |
| Any page | `?` | Show all shortcuts |
| Any page | `G` then `H` `A` `P` `B` `J` `C` `F` | Go to Home, About, Projects, Blog, Journal, Contact, Fun |
| In search | ↑ ↓, Enter, ⌘/Ctrl Enter | Move, open, open in a new tab |
| In search | → / ← | Into / out of the selected result's sections |
| In search | Tab / Shift Tab | Switch between All, Projects, Posts and Pages |
| In search | Esc | Back out of sections, then clear, then close |

---

## Tech Stack

- **Framework:** Next.js 15 App Router
- **Styling:** Tailwind CSS
- **Content:** MDX + Contentlayer
- **Database:** Upstash Redis (view counts, leaderboard, search rate limit and query cache); Neon Postgres + pgvector (semantic search)
- **Search:** MiniSearch (in the browser); `bge-small-en-v1.5` embeddings on `onnxruntime-web` + Tokenizers.js (server and ingest)
- **Images:** `sharp` for Next.js image optimization when self-hosted (`next start`)
- **Analytics:** Vercel Web Analytics + Speed Insights
- **Deployment:** Vercel
- **Animations:** Framer Motion
- **Icons:** Lucide React
- **QR code:** qrcode.react
- **Mobile input:** react-swipeable
- **Markdown:** Rehype + Remark plugins
- **Code Formatting:** Rome
- **Font:** Inter (Google Fonts) + CalSans

---

## About me

Software engineering leader with over 11 years of experience. I work on system architecture, AI/ML security and building engineering teams.

- **Languages:** Python, Java, Golang, React, C++, JavaScript, Solidity, TypeScript, Rust
- **Cloud & Infrastructure:** AWS, Google Cloud, Azure
- **Data & Analytics:** Big Data, Google BigQuery
- **Blockchain:** Smart Contracts, DApps
- **DevOps:** Kubernetes, CI/CD, Docker

Microsoft Scholarship (2012-2013), Google Scholarship (2011-2012), Dean's List at the University of Massachusetts Lowell.

---

## Connect

- [Email](mailto:developer.ericgitangu@gmail.com)
- [LinkedIn](https://www.linkedin.com/in/ericgitangu)
- [Portfolio](https://developer.ericgitangu.com)
- [Blog](https://developer.ericgitangu.com/blog) ([RSS](https://developer.ericgitangu.com/blog/rss.xml))
- [Interactive résumé](https://resume.ericgitangu.com)

---

## Local development

```bash
pnpm install
pnpm dev
```

| Script | Does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm build` | Fetches the pinned, hash-checked embedding model into `.search-model/` (`scripts/fetch-search-model.mjs`), then `next build` |
| `pnpm start` | Serves the production build |
| `pnpm search:ingest` | Embeds published content into Postgres for semantic search (see below) |

Every environment variable is optional; without one, the site still builds and runs.

| Variable | Used for | Without it |
|---|---|---|
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | View counts, the Snake leaderboard, the search rate limit and query cache | Builds still succeed and views show 0 |
| `SEARCH_DATABASE_URL` | Semantic ("Related by topic") results; a **read-only** Postgres role | Search is keyword-only |
| `SEARCH_INGEST_DATABASE_URL` | `pnpm search:ingest` only; the owner role. Never add it to Vercel | n/a |
| `VERCEL_ANALYTICS_TOKEN` | The daily snapshot reads Vercel Web Analytics with it. Scope it to this project only; it expires, so renew it before then | The cron returns 502 and the footer history stops updating |
| `CRON_SECRET` | Authorises the Vercel cron call to `/api/analytics/snapshot` | The route returns 401 (it fails closed) |
| `ANALYTICS_PROJECT_ID`, `ANALYTICS_TEAM_ID` | Override which Vercel project the snapshot reads | Defaults to `deveric-io` and its team |
| `SEARCH_WRITER_DATABASE_URL` | Automatic ingest; the `search_writer` role (rows of `search_chunks` only). GitHub Actions secret, and for the fallback Vercel (Sensitive, production) | n/a |

**Semantic search setup** (once): run `db/search-schema.sql` against a Postgres database with pgvector. Create the read-only `search_reader` role in SQL, as the comments in that file describe, and set `SEARCH_DATABASE_URL` to it.

**Ingest runs automatically on production deploys.** The primary path is the [Search ingest](.github/workflows/search-ingest.yml) GitHub Action, which runs once the deployment is live. As a fallback for when Actions cannot run, the Vercel production build also ingests after `next build` when `SEARCH_WRITER_DATABASE_URL` is set there; a failure logs `search-ingest-build: WARNING` and does not fail the deploy. Removing that Vercel variable leaves the Action as the only path. After a rollback to an older deployment, or to ingest by hand, run it against the deployed site. It is idempotent: only changed chunks are embedded, and removed ones are deleted.

```bash
SEARCH_INGEST_DATABASE_URL=… pnpm search:ingest
```

Before a deploy, ingest from a local build instead:

```bash
pnpm build && pnpm start -p 3127
pnpm search:ingest -- --source http://localhost:3127/search-index.json
```
