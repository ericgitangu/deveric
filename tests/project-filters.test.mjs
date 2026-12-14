// Run: node --test tests/*.test.mjs  (Node 22.18+ strips TypeScript types itself.)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
	applySelection,
	emptySelection,
	facetCounts,
	isEmpty,
	parseSelection,
	toggle,
	writeSelection,
} from "../app/lib/projects/filtering.ts";

const items = [
	{ slug: "a", tags: ["lang:rust", "fw:axum", "arch:serverless"] },
	{ slug: "b", tags: ["lang:go", "arch:serverless"] },
	{ slug: "c", tags: ["lang:rust", "lang:typescript", "fw:nextjs", "arch:pwa"] },
	{ slug: "d", tags: ["lang:typescript", "fw:nextjs"] },
];
const known = new Set(["lang:rust", "lang:go", "lang:typescript", "fw:axum", "fw:nextjs", "arch:serverless", "arch:pwa"]);
const isKnown = (g, id) => known.has(`${g}:${id}`);
const order = (g, id) => [...known].indexOf(`${g}:${id}`);
const slugs = (xs) => xs.map((x) => x.slug);

test("OR within a group", () => {
	const sel = { ...emptySelection(), lang: ["rust", "go"] };
	assert.deepEqual(slugs(applySelection(items, sel)), ["a", "b", "c"]);
});

test("AND across groups", () => {
	const sel = { ...emptySelection(), lang: ["rust", "go"], arch: ["serverless"] };
	assert.deepEqual(slugs(applySelection(items, sel)), ["a", "b"]);
});

test("empty selection keeps everything", () => {
	assert.equal(applySelection(items, emptySelection()).length, 4);
	assert.ok(isEmpty(emptySelection()));
});

test("counts hold other groups fixed and ignore their own", () => {
	const sel = { ...emptySelection(), lang: ["rust"], arch: ["serverless"] };
	const c = facetCounts(items, sel);
	// languages are counted among serverless projects: rust a, go b
	assert.equal(c.get("lang:rust"), 1);
	assert.equal(c.get("lang:go"), 1);
	assert.equal(c.get("lang:typescript"), undefined);
	// architectures are counted among rust projects: a serverless, c pwa
	assert.equal(c.get("arch:serverless"), 1);
	assert.equal(c.get("arch:pwa"), 1);
	// frameworks need both rust and serverless: only a
	assert.equal(c.get("fw:axum"), 1);
	assert.equal(c.get("fw:nextjs"), undefined);
});

test("parse drops unknown ids, dedupes, lowercases and orders", () => {
	const sel = parseSelection(new URLSearchParams("lang=Go,rust,rust,cobol&fw=&arch=pwa"), isKnown, order);
	assert.deepEqual(sel, { lang: ["rust", "go"], fw: [], arch: ["pwa"] });
});

test("write keeps q and removes empty groups", () => {
	const p = new URLSearchParams("q=ledger&lang=go&page=2");
	writeSelection(p, { lang: [], fw: ["nextjs"], arch: ["serverless", "pwa"] });
	assert.equal(p.toString(), "q=ledger&page=2&fw=nextjs&arch=serverless%2Cpwa");
});

test("toggle adds in vocabulary order and removes", () => {
	let sel = toggle(emptySelection(), "lang", "go", order);
	sel = toggle(sel, "lang", "rust", order);
	assert.deepEqual(sel.lang, ["rust", "go"]);
	sel = toggle(sel, "lang", "rust", order);
	assert.deepEqual(sel.lang, ["go"]);
});
