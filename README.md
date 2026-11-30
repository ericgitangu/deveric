<div align="center">
  <a href="https://developer.ericgitangu.com">
    <img src="https://developer.ericgitangu.com/_next/image?url=%2Ffavicon.png&w=96&q=75" style="border-radius: 50%" alt="deveric.io logo"/>
    <h1 align="center">Eric Gitangu — deveric</h1>
  </a>
</div>

<div align="center">

[![Next.js](https://img.shields.io/badge/Next.js-13-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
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

My personal website, built with [Next.js 13](https://nextjs.org/), [Tailwind CSS](https://tailwindcss.com/), [Upstash Redis](https://upstash.com?ref=deveric.io), [Contentlayer](https://www.contentlayer.dev/), [Neon Postgres](https://neon.tech) with pgvector for semantic search, and deployed to [Vercel](https://vercel.com/).

---

## Features

- ⚡️ Next.js 13 App Router
- 🎨 Tailwind CSS for styling
- 📈 Upstash Redis for view counting
- 📝 MDX for content management via Contentlayer
- 🎭 Framer Motion animations
- 📊 Vercel Web Analytics (pageviews) and Speed Insights (Core Web Vitals)
- 🌓 Dark mode optimized
- 📱 Responsive design
- 🔍 SEO: per-route canonicals and metadata, generated OG images, JSON-LD, sitemap, `noindex` on non-canonical hosts
- 🔗 Social media integration
- 📄 Engineering blog with RSS (`/blog/rss.xml`), paginated (`/blog/page/N`)
- 🖼️ Project showcase, paginated (`/projects/page/N`, 12 per page)
- 🔎 Site-wide search: a ⌘K / Ctrl K palette (also `/` and the hero search box) over projects, posts, pages and quick actions
- 🧭 Search inside each list (`/projects`, `/blog`) across every page, with shareable `?q=` links
- 🧠 Semantic search: results related by meaning, not just matching words (Neon Postgres + pgvector, self-hosted embedding model)
- ⌨️ Keyboard shortcuts: `G` then `H`/`A`/`P`/`B`/`J`/`C`/`F` to jump between pages, `?` for the full list
- 📊 Page view counter
- 🎨 Custom animations
- 🔒 TypeScript support
- 📃 Resume request support
- 🕺 Fun zone with an interactive snake game with stats and Redis leaderboard
- 💡 Dev Tip carousel: 61 curated senior-engineering tips in a fixed-size card with prev/next, swipe, arrow keys and auto-advance
- 🪪 Virtual business card — QR code, vCard/VCF download, WhatsApp link
- 🎓 Certifications carousel — 82 certs, 9 authorities, 10 domains
- 📲 PWA — installable on iOS and Android

---

## Technical highlights

### Projects — Contentlayer + Redis view counting

MDX project files processed by Contentlayer at build time into typed `Project` objects. Each project page increments a view counter in Upstash Redis (`INCR`) server-side on load. Content is static; only the counter is dynamic. The listing is paginated: page 1 keeps the featured layout, and `/projects/page/N` pages (12 projects each) are statically generated with crawlable prev/next links. The blog index works the same way, at 10 posts per page.

### Certifications — 82 certs, 9 authorities, 10 domains

82 certifications from LinkedIn Learning (31), Meta (21), Coursera (16), HackerRank (6), DeepLearning.AI (2), SoloLearn (2), Udemy (2), Duke University and HackerX. Domains: Backend, Frontend, Mobile, Data Science, Blockchain, Security, DevOps, Languages, AI/ML, Fundamentals. Rendered in a client-side filtered `CertificationCarousel` — no server round-trip for domain switching.

### Virtual business card — vCard/ICS + QR code

VCF served at `/eric-gitangu.vcf` (importable by iOS Contacts, Android, Outlook, macOS Contacts). QR code generated client-side via `qrcode.react` pointing to the VCF URL. WhatsApp deep-link QR. Fixed left-edge tab on desktop, floating bottom-left pill on mobile.

### Snake game — canvas, swipe, haptic feedback, Redis leaderboard

Canvas rendering with a 20px grid, responsive sizing (300–400px), keyboard arrows + `react-swipeable` for mobile, speed curve 200ms → 50ms floor, Vibration API haptics via `useHaptics`, `ZADD` to Upstash Redis sorted set `snake:leaderboard` on game over, top-10 leaderboard rendered alongside the game.

### Fun zone

Snake game + the Dev Tip carousel + `Particles` (canvas particle system, zero library dependencies).

The Dev Tip card (`TipFetcher`, data in `app/data/tips.json` via `/api/tips`) holds 61 curated tips across payments, distributed systems, Rust, Go, Java/Spring, .NET, AI agents, observability, cloud cost, security and leadership. The card has a fixed height, so the layout never jumps between tips. It shows its position, has prev/next buttons and swipe, and arrow keys work while the card has focus (scoped so they never steer the snake). It auto-advances every 12 s, pauses on hover, keyboard focus or touch, and doesn't auto-advance or animate when the visitor prefers reduced motion.

### PWA

`PWAInstallPrompt` hooks the `beforeinstallprompt` browser event for a custom install prompt. `manifest.json` generated at build. Installable on iOS (Add to Home Screen) and Android.

### SEO and structured data

Schema.org JSON-LD for `Person`, `WebSite`, `ProfilePage`, `BreadcrumbList`, `ItemList`, `AboutPage`. Per-page `generateMetadata` for og/twitter tags — no third-party SEO library. Every route sets its own canonical. Paginated listings get their own canonical URLs and sitemap entries, and `/…/page/1` redirects to the listing. Hosts other than `developer.ericgitangu.com` (for example `*.vercel.app`) send `X-Robots-Tag: noindex`.

### Search — instant keyword results, then results by meaning

One corpus feeds every search. `app/lib/search/corpus.ts` turns published projects, posts and the fixed pages into documents split by heading, served as a static `/search-index.json`.

- **Keyword (in the browser).** The index loads on first focus of a search box, and [MiniSearch](https://github.com/lucaong/minisearch) searches it in memory on every keystroke. It does prefix and typo-tolerant matching, weights title above tags, description, headings and body, drops English stopwords, and highlights whole words.
- **Semantic (on the server).** `GET /api/search` embeds the query with a self-hosted model (`bge-small-en-v1.5`, via `onnxruntime-web` WASM and Tokenizers.js; no paid API, and queries never leave our own infrastructure). It then ranks chunks in Neon Postgres by full-text rank and pgvector distance, fused with reciprocal rank fusion. Results found only by meaning appear as "Related by topic". Any failure leaves the keyword results in place.
- **Palette (⌘K).** The search query is shown in the display font. A preview pane shows the selected result's sections; → moves into them and Enter opens that exact heading. Tab switches scope; quick actions include copying the email address. The palette is a native `<dialog>` and an accessible combobox.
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

- **Framework:** Next.js 13 App Router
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

## My spiel

I'm a seasoned software engineering leader with over 11 years of experience. I specialize in architecting scalable systems, driving technical strategy, and building high-performing engineering teams.

### Professional Expertise

- 🎯 Technical Leadership & Strategy
- 🛡️ AI/ML Security Solutions
- 🏗️ Scalable System Architecture
- 👥 Team Building & Mentorship
- 🚀 Product Development Lifecycle

### Technical Proficiency

- **Languages:** Python, Java, Golang, React, C++, JavaScript, Solidity, TypeScript, Rust
- **Cloud & Infrastructure:** AWS, Google Cloud, Azure
- **Data & Analytics:** Big Data, Google BigQuery
- **Blockchain:** Smart Contracts, DApps
- **DevOps:** Kubernetes, CI/CD, Docker

### Notable Achievements

- 🎓 Microsoft Scholarship Recipient (2012–2013)
- 🏆 Google Scholarship Recipient (2011–2012)
- 📚 Dean's List — University of Massachusetts Lowell

---

## Connect

- 📧 [Email](mailto:developer.ericgitangu@gmail.com)
- 🔗 [LinkedIn](https://www.linkedin.com/in/ericgitangu)
- 🌐 [Portfolio](https://developer.ericgitangu.com)
- 📝 [Blog](https://developer.ericgitangu.com/blog) ([RSS](https://developer.ericgitangu.com/blog/rss.xml))
- 📄 [Interactive résumé](https://resume.ericgitangu.com)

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
| `SEARCH_INGEST_DATABASE_URL` | `pnpm search:ingest` only; the owner role. Never add it to Vercel | — |

**Semantic search setup** (once): run `db/search-schema.sql` against a Postgres database with pgvector. Create the read-only `search_reader` role in SQL, as the comments in that file describe, and set `SEARCH_DATABASE_URL` to it.

**After content changes**, ingest from the deployed site. It is idempotent: only changed chunks are embedded, and removed ones are deleted.

```bash
SEARCH_INGEST_DATABASE_URL=… pnpm search:ingest
```

Before a deploy, ingest from a local build instead:

```bash
pnpm build && pnpm start -p 3127
pnpm search:ingest -- --source http://localhost:3127/search-index.json
```
