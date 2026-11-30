#!/usr/bin/env node
// Last step of `pnpm build`: on a Vercel production build, ingests the search
// index that build just rendered. This is the fallback for the primary path,
// .github/workflows/search-ingest.yml, when GitHub Actions cannot run.
//
// Never fails the build: lexical search needs no database, so a database or
// model problem only leaves semantic results behind until the next ingest.

import { spawnSync } from "node:child_process";

const INDEX = ".next/server/app/search-index.json.body";
const TIMEOUT_MS = 8 * 60 * 1000;

const say = (message) => process.stdout.write(`search-ingest-build: ${message}\n`);

const url = process.env.SEARCH_WRITER_DATABASE_URL?.trim();
if (process.env.VERCEL_ENV !== "production") {
	say("skipped (not a Vercel production build)");
} else if (!url) {
	say("skipped (SEARCH_WRITER_DATABASE_URL is not set)");
} else {
	const run = spawnSync(process.execPath, ["scripts/search-ingest.mjs", "--source", INDEX], {
		stdio: "inherit",
		timeout: TIMEOUT_MS,
		env: { ...process.env, SEARCH_INGEST_DATABASE_URL: url },
	});
	if (run.status !== 0) {
		const why = run.error?.message ?? run.signal ?? `exit ${run.status}`;
		process.stderr.write(
			`search-ingest-build: WARNING ingest failed (${why}). The deploy continues; run pnpm search:ingest by hand.\n`,
		);
	}
}
