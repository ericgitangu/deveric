# Dependabot triage and upgrade, 30 Nov 2026

Branch `fix/security-alerts-2026-11-30`, based on `main` at `7e53ca0`, which is what production served when this started. Production is the Vercel project `deveric-io` (Node 22.x, `developer.ericgitangu.com`, deployment `dpl_5t6M5duenPM1WEQ6mm3h7F8RbXLQ`). A second project, `deveric`, builds the same repository but serves only `*.vercel.app` hosts.

The push of `7e53ca0` reported 147 alerts. The API listed 153 open alerts when this triage ran: 8 critical, 75 high, 59 moderate and 11 low. Dependabot raises an alert on a direct dependency twice, once for `package.json` and once for `pnpm-lock.yaml`. That is why `next` shows 68 alerts for 34 advisories.

**Result: 150 of the 153 alerts are fixed**: all 8 critical, 73 of 75 high, 58 of 59 moderate and all 11 low. The 3 still open sit in contentlayer2's build-time telemetry and field validation; see "Still open".

"Fixed" means that no version in the new `pnpm-lock.yaml` falls inside the advisory's vulnerable range. The same check run on the old lockfile matches all 153 alerts. Dependabot itself re-evaluates only after a push.

## What runs where

Dependabot marks everything under `dependencies` as "runtime". The real reach was measured on `pnpm build` output.

- **Serverless functions.** Vercel builds each function from `next-minimal-server.js.nft.json` plus the route's own trace (`@vercel/next` `server-build.ts`, used for Next >= 13.5.4).
  - On Next 13.5.11, the only flagged packages traced there were `next`'s own postcss 8.4.31, with nanoid and source-map-js.
  - On Next 15.5.29, no flagged package is traced into any function.
  - `sharp` appears only in `next-server.js.nft.json`, the self-hosted `next start` path.
- **Client.** `@babel/runtime` reaches the browser through emotion and MUI.
- **Build only.** Contentlayer, with its OpenTelemetry, gRPC, protobuf, YAML, TOML and zod dependencies, plus Tailwind, autoprefixer and browserslist.
- **Unused.** `redirects` (added in `acf4703`, May 2023) and `react-wrap-balancer` are imported nowhere. Both are removed.

## What changed

| Commit | Change |
|---|---|
| `872043a` | sharp `^0.35.5`; overrides for postcss, nanoid, source-map-js and @babel/runtime |
| `cdb7602` | `redirects` removed; same-major overrides for the build-time transitives |
| `14614d7` | Next 13.5.11 → 15.5.29 with React 19.3, plus framer-motion 11, lucide-react 0.577, TypeScript 5.9 and the code changes Next 15 requires |
| `dd331c3` | contentlayer → contentlayer2 0.5.8 (MDX 3), remark-gfm 4, esbuild 0.25, overrides pruned, release-age setting, this note |
| follow-up | the release-age setting moves from `pnpm-workspace.yaml` to `.npmrc`: the `deveric-io` preview failed on it (see Verification) |

Fixed, by package (alert counts):

| Package | Now | Alerts | How |
|---|---|---|---|
| next | 15.5.29 | 6 critical, 24 high, 30 moderate, 8 low | upgrade (needs React 19) |
| sharp | 0.35.5 | 6 high | direct bump |
| protobufjs, @protobufjs/utf8 | 7.6.6, 1.1.2 | 2 critical, 5 high, 6 moderate | override `^7.6.3` |
| js-yaml | 3.15.2 | 6 high, 4 moderate | `gray-matter>js-yaml ^3.15.2` (the 4.x copy left with contentlayer 0.3) |
| toml | 5.0.1 | 6 high | override `^5.0.1` (forced major, see Verification) |
| brace-expansion, minimatch, braces, micromatch, picomatch | 1.1.22, 3.1.5, 3.0.3, 4.0.8, 2.3.2 | 10 high, 4 moderate, 1 low | same-major overrides |
| lodash, merge, path-to-regexp | removed | 6 high, 1 moderate | `redirects` removed |
| @grpc/grpc-js | 1.14.7 | 3 high, 1 moderate, 1 low | override `^1.13.6` |
| nanoid, source-map-js, postcss | 3.3.20, 1.2.4, 8.5.33 | 6 high, 4 moderate | overrides (next 15 still pins postcss 8.4.31) |
| browserslist | 4.29.6 | 1 high | override |
| esbuild | 0.25.12 | 2 moderate | direct bump, possible once on contentlayer2 |
| estree-util-value-to-estree | 3.5.0 | 1 moderate | via remark-mdx-frontmatter 4 (contentlayer2) |
| uuid | 11.1.1 | 1 moderate | override `^11.1.1` (forced major) |
| postcss-selector-parser | 6.1.6 | 1 moderate | override `^6.1.5` (typography pins 6.0.10 exactly) |
| zod, yaml, @babel/runtime, diff | 3.25.76, 1.10.3, 7.29.15, removed | 4 moderate, 1 low | contentlayer2 range, overrides, MDX 3 drops uvu/diff |

Overrides kept in `package.json` are the ones where some parent still declares a range that admits a vulnerable version. Four were pruned after the contentlayer2 move: `remark-mdx-frontmatter>js-yaml`, `@contentlayer/source-files>yaml`, `zod` and `diff`. `@opentelemetry/api ~1.9.0` is new: contentlayer2 wants `^1.9.0`, its OTel 1.30 SDK packages want `<1.10`, and this puts them on one version with no unmet peers.

## Still open (3, build-only)

| Package (locked) | Alert | Fix needs | Why not now | Risk |
|---|---|---|---|---|
| zod 3.25.76 | GHSA-mrhx-c7xc-m3w5 (high): memory exhaustion validating oversized constrained collections | zod 4.6.6 | contentlayer2 0.5.8 builds its field codecs at import time with single-argument `zod.record(zod.any())`, which zod 4 removed (zod v4 changelog, "drops single argument usage"). | Low: validates this repo's own frontmatter at build time. |
| @opentelemetry/propagator-jaeger 1.30.1 | GHSA-45rx-2jwx-cxfr (high): DoS in `JaegerPropagator` via crafted trace headers | 2.9.0 | OTel 2.x would have to replace contentlayer2's whole 1.30 SDK. | Low: the propagator parses incoming request headers, and contentlayer runs no server. |
| @opentelemetry/core 1.30.1 | GHSA-8988-4f7v-96qf (moderate): unbounded baggage allocation | 2.8.0 | Same OTel 1.x tree. | Low: same reason. |

All three clear when contentlayer2 moves to zod 4 and OTel 2, or when the content pipeline moves off Contentlayer.

## Verification

Everything below was observed, not inferred.

- **Builds.** `pnpm build`, with network to huggingface.co for the search model, passed after every step and from an empty `.next` and `.contentlayer` each time. 74 documents were generated each time.
- **Route render modes on Next 15** match the Next 13 build. `/api/tips` and `/blog/rss.xml` are kept prerendered with `dynamic = "force-static"`, since Next 15 stopped caching GET route handlers by default. `/projects/[slug]/opengraph-image` is now prerendered too; it used to render per request.
- **Rendered content.** For all 71 blog and project pages in production's sitemap, the rendered MDX body, HTTP status, `<title>` and meta description were compared between production (Next 13, contentlayer 0.3, MDX 2) and local `next start` builds. They were identical on Next 15 with contentlayer 0.3, on Next 15 with contentlayer2 and MDX 3, and after the forced-major overrides. The bodies included 20 pages with highlighted code, 7 with GFM tables and 71 with heading anchors.
- **Generated data and CSS.** The data in all 77 contentlayer JSON files is identical (compiled MDX code differs run to run from minifier naming, even with the same lockfile). The compiled CSS is byte-identical before and after `postcss-selector-parser` 6.1.6.
- **toml 5.** No content here uses TOML (`+++`) frontmatter, so the build never runs that path. A diagnostic compile through the installed `remark-mdx-frontmatter` 4 with toml 5.0.1 parsed TOML frontmatter (strings, arrays, tables) correctly.
- **Smoke test** (`next start`). Every page, feed, sitemap, robots, `/api/tips`, `/search-index.json` and both OG images returned 200. Redirects returned 308, and unknown slugs and pages 404. `theme-color` is still emitted (moved to the `viewport` export). `sitemap.xml` and `robots.txt` still use the serving host. sharp 0.35.5 served WebP through `/_next/image`.
- **Browser** (built-in browser, local build). `/`, `/certifications`, `/projects/agent-plane`, `/fun`, `/about` and `/contact` hydrated with no React or hydration warnings; `window.next.version` was 15.5.29. The only failed requests were `/_vercel/insights` and `/_vercel/speed-insights`, which exist only on Vercel. The ⌘K palette opened and returned 18 grouped, highlighted results with a preview.
- **Search model.** All 5 model and WASM-runtime files are traced into `/api/search` after `outputFileTracingIncludes` moved to the top level. Semantic results need the Neon env, so they are checked on the Vercel preview.
- **Supply chain.** Every new version was resolved under `minimumReleaseAge` of 7 days. That rule now lives in `.npmrc` (`minimum-release-age=10080`), and pnpm 10's `pnpm config get minimumReleaseAge` returns 10080 from it.
- **Vercel installs with two pnpm versions.** `deveric-io` (production) uses pnpm 9.15.9, picked by project creation date; `deveric` uses pnpm 10.28. The first preview of `dd331c3` failed on `deveric-io` with `ERROR packages field missing or empty`, because pnpm 9 rejects a `pnpm-workspace.yaml` that has no `packages` list. That is why the setting moved to `.npmrc`, which pnpm 9 ignores. pnpm 9 also runs dependency build scripts (protobufjs, esbuild, contentlayer2), which pnpm 10 skips.

## Behaviour changes to know

- **First-load JS** grows from 80.7 to 102 kB shared. That is the React 19 + Next 15 runtime.
- **Project share cards** are prerendered at build time. Satori logs "Failed to load dynamic font for ⌘" for the `deveric.io` card, the same fallback-font miss the per-request render had on Next 13.
- **Client IP:** `NextRequest.ip` no longer exists. `/api/search` rate limiting and `/api/incr` dedupe now read `x-real-ip`, then the first `x-forwarded-for` hop.
- **Self-descriptions:** README and the `deveric.io` project write-up now say Next.js 15. ADR 0001 keeps "Next.js 13.5", the context when that decision was made.

## Debt and follow-ups

- **Remaining overrides are pins on transitive dependencies.** Remove each when its parent's own range excludes the vulnerable versions. toml, uuid and postcss-selector-parser are forced past their parents' declared majors, so revisit those first when contentlayer2, mdx-bundler or @tailwindcss/typography release.
- **contentlayer2 0.5.8 dates from May 2025.** If it stalls, moving the MDX pipeline off Contentlayer closes the last 3 alerts.
- **`pages/api/incr.ts` has an older bug.** When the dedupe key already exists it builds a 202 response but does not return it, so repeat views still increment. Not changed here.
- **`minimumReleaseAge` is now repo policy** for anyone resolving with pnpm >= 10.16. An urgent security release younger than 7 days needs a `minimum-release-age-exclude` entry.
- **Align the pnpm versions.** Pinning `packageManager` in `package.json` would make Vercel (both projects) and local installs use one version. That changes deploy tooling, so it is a separate decision.
- **Dependabot PRs** #8 (sharp), #9 (zod), #10 (next 15.5.29), #11 (protobufjs) and #12 (brace-expansion) are covered by this branch.
- **sharp 0.35.6** came out on 28 Nov 2026, two days before this triage (memory-leak fixes, libvips 1.3.5). It was skipped for being that new; take it in the next routine update.
