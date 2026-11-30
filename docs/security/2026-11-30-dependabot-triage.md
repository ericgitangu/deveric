# Dependabot triage, 30 Nov 2026

Branch `fix/security-alerts-2026-11-30`, based on `main` at `7e53ca0`.

The push of `7e53ca0` reported 147 alerts. The API listed 153 open alerts when this triage ran: 8 critical, 75 high, 59 moderate and 11 low. Dependabot raises an alert on a direct dependency twice, once for `package.json` and once for `pnpm-lock.yaml`. That is why `next` shows 68 alerts for 34 advisories.

**Result: 71 of the 153 alerts are fixed on this branch** (2 critical, 43 high, 23 moderate, 3 low). The 82 still open are `next` (68) and 14 alerts on build-time packages whose fix falls outside the range their parent declares. Every one of them is listed below with its reason.

"Fixed" means that no version in the new `pnpm-lock.yaml` falls inside the advisory's vulnerable range. The same check run on the old lockfile matches all 153 alerts. Dependabot itself re-evaluates only after a push.

## What runs where

Dependabot marks everything under `dependencies` as "runtime". The real reach was measured on `pnpm build` output:

- **Serverless functions.** Vercel builds each function from `.next/next-minimal-server.js.nft.json` plus the route's own trace (`@vercel/next` `server-build.ts`, used for Next >= 13.5.4). Across all 26 traces, the only flagged packages were `next`'s own `postcss` 8.4.31, with its `nanoid` 3.3.6 and `source-map-js` 1.0.2. `sharp` appears only in `next-server.js.nft.json`, which is the self-hosted `next start` path.
- **Bundled chunks.** `.next/server` and `.next/static` contain no signature strings from js-yaml, toml, zod, protobufjs, grpc-js, the OpenTelemetry Jaeger propagator, lodash, minimatch, picomatch or brace-expansion.
- **Client.** `@babel/runtime` reaches the browser through `@emotion/react`.
- **Build only.** contentlayer 0.3.3 pulls in protobufjs, grpc-js, OpenTelemetry, js-yaml, toml, zod, uuid, esbuild and micromatch, and runs them while generating content from this repo's own MDX. Tailwind, autoprefixer and browserslist run in the CSS build.
- **Unused.** `redirects` was added in `acf4703` (May 2023) and is imported nowhere. The site's redirects live in `next.config.mjs`.

## Fixed

| Package | Change | Alerts closed | Where it runs |
|---|---|---|---|
| sharp | `^0.34.5` → `^0.35.5` (locked 0.35.5) | 6 high | self-hosted image optimizer |
| postcss | override `^8.5.23` (next pins 8.4.31); devDependency spec to `^8.5.23` | 2 high, 3 moderate | traced into functions |
| nanoid | override `^3.3.18` | 3 high, 1 moderate | traced into functions (via postcss) |
| source-map-js | override `^1.2.2` | 1 high | traced into functions (via postcss) |
| @babel/runtime | override `^7.26.10` | 1 moderate | client (emotion) |
| redirects | removed (unused) | lodash 1 high + 1 moderate, merge 2 high, path-to-regexp 3 high | nowhere |
| protobufjs, @protobufjs/utf8 | override `^7.6.3` → 7.6.6 | 2 critical, 5 high, 6 moderate | contentlayer telemetry |
| @grpc/grpc-js | override `^1.13.6` → 1.14.7 | 3 high, 1 moderate, 1 low | contentlayer telemetry |
| js-yaml | `gray-matter>js-yaml ^3.15.2`, `remark-mdx-frontmatter>js-yaml ^4.3.2` | 6 high, 4 moderate | frontmatter parsing |
| minimatch, brace-expansion, braces, micromatch, picomatch | overrides on the same major line | 10 high, 4 moderate, 1 low | globbing in contentlayer and tailwind |
| browserslist | override `^4.28.7` → 4.29.6 | 1 high | autoprefixer |
| zod | override `^3.22.3` → 3.25.76 | 1 moderate | contentlayer config validation |
| yaml | `cosmiconfig>yaml`, `@contentlayer/source-files>yaml` `^1.10.3` | 1 moderate | config loading |
| diff | override `^5.2.2` | 1 low | uvu (contentlayer) |

Every override stays inside the range its parent already declares; the overrides only move the lockfile. The lockfile was resolved with `--config.minimumReleaseAge=10080` (7 days), so no package was taken in the week it was published. For example, postcss resolved to 8.5.33, not the 3-day-old 8.5.34.

## Deferred

### next 13.5.11: 68 alerts (6 critical, 24 high, 30 moderate, 8 low)

None of these has a fix on 13.x. The 2024 and 2025 advisories are fixed in 14.2.35. Every 2026 advisory needs 15.5.x, and all 68 need **15.5.29**. That is a major upgrade, and `next-contentlayer@0.3.3` blocks it: its peer range is `next ^12 || ^13`. Upgrading means moving to the maintained fork `next-contentlayer2` (peer range `next >=12`) or another MDX pipeline, and working through the Next 15 App Router changes. It is a separate decision, and it is the same change as Dependabot PR #10 (`next` → 15.5.29).

How the critical and high advisories apply to this deployment:

| Advisory | This deployment |
|---|---|
| CVE-2026-75604: RCE on Windows-hosted servers (critical) | Vercel functions run on Linux. Not applicable. |
| GHSA-2xp9-vwfh-vxw4: libheif RCE via AVIF in Image Optimization (critical) | The bug is in sharp's libheif, fixed in sharp 0.35.4 (GHSA-rgj7-g3m4-5g8c). This branch ships 0.35.5. On Vercel, sharp is not in the function trace, and Vercel documents that its own image service serves `/_next/image` (documented behavior, not observed here). |
| GHSA-2464-fhr4-w9xw: librsvg RCE via SVG in Image Optimization (critical) | The advisory's own workaround is sharp >= 0.35.5, which this branch applies. Next 13.5.11 also refuses SVG before it reaches sharp unless `images.dangerouslyAllowSVG` is set, and it is not. There are no `images.remotePatterns`, so only local files can be requested. |
| Server Components DoS family (GHSA-h25m-26qc-wcjf, -q4gf-8mx6-v5v3, -8h8q-6873-q5fj, -mwv6-3258-q52c, -5j59-xgg2-r9c4) | **Reachable.** Every App Router page can take a crafted request. The impact is CPU time and invocations, not data. This is the main reason to schedule the upgrade. |
| Server Actions DoS and SSRF (CVE-2026-64641, CVE-2026-94482, CVE-2024-34351) | The app defines no server actions (no `"use server"` anywhere). Whether the action-request parser can still be reached without any actions was not tested. |
| Middleware and authorization bypasses (CVE-2024-51479, CVE-2026-44573) | There is no `middleware.ts` and no i18n config. Not applicable. |
| Rewrites SSRF (CVE-2026-64645) | `next.config.mjs` has no rewrites. Not applicable. |
| WebSocket upgrade SSRF (CVE-2026-44578) | The app uses no WebSockets. Exposure on Vercel was not tested. |

Moderate and low `next` advisories include cache confusion and poisoning, Image Optimizer DoS and disk growth, `beforeInteractive` and CSP-nonce XSS (neither is used here), request smuggling in rewrites (no rewrites) and dev-server origin checks (not in production). They are cleared by the same upgrade.

### Build-only packages whose fix is outside the declared range

All of these come in through contentlayer 0.3.3, whose last release was in 2023, or through the CSS toolchain. They run only during `pnpm build`, on MDX and config files in this repository. Reaching them would take a malicious commit, which already means arbitrary code execution at build time. **Risk: low.**

| Package (locked) | Alerts open | Fix needs | Why it is not overridden |
|---|---|---|---|
| toml 3.0.0 | 6 high | 4.1.2 / 5.0.1 | `remark-mdx-frontmatter@1.1.1` declares `^3.0.0`, and no content in this repo uses TOML frontmatter, so the build would not exercise a forced major. |
| zod 3.25.76 | 1 high (GHSA-mrhx-c7xc-m3w5) | 4.6.6 | contentlayer is written against zod 3. The moderate alert is fixed. |
| @opentelemetry/propagator-jaeger 1.14.0 | 1 high | 2.9.0 | Exact pin from `@opentelemetry/sdk-trace-node@1.14.0`. The propagator parses incoming trace headers, and contentlayer runs no server. |
| @opentelemetry/core 1.13/1.14 | 1 moderate | 2.8.0 | Same OpenTelemetry 1.x tree. |
| uuid 8.3.2 | 1 moderate | 11.1.1 | `mdx-bundler` declares `^8.3.2`. Only affects v3/v5/v6 with a caller-supplied buffer. |
| estree-util-value-to-estree 1.3.0 | 1 moderate | 3.3.3 | `remark-mdx-frontmatter` declares `^1.0.0`. |
| esbuild 0.17.0 (direct) | 2 moderate | 0.25.0 | Affects esbuild's dev server, which is never started here. `mdx-bundler@9.2.1` and contentlayer are built against 0.17. |
| postcss-selector-parser 6.0.10 | 1 moderate | 6.1.5 | `@tailwindcss/typography@0.5.9` pins `6.0.10` exactly. Only parses this repo's CSS. |

Moving off contentlayer 0.3.3, which the Next upgrade requires anyway, clears most of this table.

## Verification

- **Builds.** `pnpm build` (with network to huggingface.co for the search model) passed on the baseline, after the runtime group and after the build-time group, the last time from an empty `.next` and `.contentlayer`. Each run generated 74 documents, and the route table matched the baseline's line for line.
- **Content.** contentlayer output generated with the old lockfile and with the new one has identical data in all 77 JSON files: titles, dates, tags, slugs and every other frontmatter field. The compiled MDX `body.code` strings differ, but they differ just as much between two runs with the same lockfile. esbuild's minifier picks different identifier names each run.
- **sharp under Next 13.5.11** (`next start`). `/_next/image?url=/ericgitangu.jpeg&w=256` returned a 200 WebP of 8,318 bytes (the source is 38,382 bytes), and the repeat request was a cache HIT. The JPEG fallback worked. Next never printed its "sharp is missing" warning. sharp 0.35's breaking changes (Node >= 20.9, removed `failOnError`, `paletteBitDepth` and sharpen properties) do not touch the API Next 13.5 calls. The Vercel project runs Node 24.x.
- **Smoke test** (`next start`). These all returned 200: `/`, `/about`, `/blog`, `/projects`, `/projects/page/2`, a blog post, a project page and its OG image, `/opengraph-image`, `/sitemap.xml`, `/robots.txt`, `/blog/rss.xml`, `/search-index.json` and `/api/tips`. Redirects such as `/projects/vishnu` returned 308. `/api/search` returned `not_configured`, as expected without the Neon env; this branch does not touch the semantic-search dependencies.
- **Not verified.** A Vercel preview deployment of this branch: nothing was pushed or deployed.

## Debt and follow-ups

- **Next 13 → 15.5.29** and **contentlayer → contentlayer2**. Large and separate; see above. Until then, the Server Components DoS advisories are reachable in production.
- **The overrides are pins on transitive dependencies.** Remove each one when its parent is upgraded, or it will hide the parent's real range. Several, such as protobufjs, grpc-js and js-yaml, disappear with contentlayer.
- **`minimumReleaseAge` was used only for this resolution.** It is not stored in the repo, so later installs and Dependabot updates do not apply it. Persisting it is a separate decision.
- **Dependabot PRs.** #8 (sharp 0.35.5), #9 (zod 3.25.76), #11 (protobufjs 7.6.6) and #12 (brace-expansion 1.1.22) are covered by this branch and can be closed once it merges. #10 (next 15.5.29) is the upgrade above.
- **sharp 0.35.6** came out on 28 Nov 2026, two days before this triage (memory-leak fixes, libvips 1.3.5). It was skipped for being that new; take it in the next routine update.
