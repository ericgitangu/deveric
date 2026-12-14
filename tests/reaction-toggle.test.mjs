// Run: node --test tests/*.test.mjs  (Node 22.18+ strips TypeScript types itself.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { takeBack, toggleLocal } from "../app/lib/community/reaction-toggle.ts";

const zero = { fire: 0, clap: 0, brain: 0 };

test("first tap gives the reaction and adds one", () => {
	const r = toggleLocal({ ...zero, brain: 2 }, [], "brain");
	assert.equal(r.giving, true);
	assert.deepEqual(r.mine, ["brain"]);
	assert.equal(r.counts.brain, 3);
});

test("second tap takes it back and lowers the count", () => {
	const r = toggleLocal({ ...zero, brain: 3 }, ["fire", "brain"], "brain");
	assert.equal(r.giving, false);
	assert.deepEqual(r.mine, ["fire"]);
	assert.equal(r.counts.brain, 2);
	assert.equal(r.counts.fire, 0);
});

test("taking back never shows a count below 0", () => {
	assert.equal(toggleLocal(zero, ["clap"], "clap").counts.clap, 0);
});

// A small stand-in for Redis sets and hashes.
function fakeStore() {
	const sets = new Map();
	const hashes = new Map();
	const store = {
		async srem(key, member) {
			return sets.get(key)?.delete(member) ? 1 : 0;
		},
		async hincrby(key, field, by) {
			const h = hashes.get(key) ?? {};
			h[field] = (h[field] ?? 0) + by;
			hashes.set(key, h);
			return h[field];
		},
		async hset(key, values) {
			hashes.set(key, { ...(hashes.get(key) ?? {}), ...values });
			return Object.keys(values).length;
		},
	};
	return { store, sets, hashes };
}

test("taking back removes the visitor and lowers the total by one", async () => {
	const { store, sets, hashes } = fakeStore();
	sets.set("who", new Set(["me", "you"]));
	hashes.set("totals", { brain: 2 });
	assert.equal(await takeBack(store, "totals", "who", "brain", "me"), true);
	assert.equal(hashes.get("totals").brain, 1);
	assert.deepEqual([...sets.get("who")], ["you"]);
});

test("a visitor who never reacted can't lower the total", async () => {
	const { store, sets, hashes } = fakeStore();
	sets.set("who", new Set(["you"]));
	hashes.set("totals", { brain: 1 });
	assert.equal(await takeBack(store, "totals", "who", "brain", "me"), false);
	assert.equal(hashes.get("totals").brain, 1);
});

test("a repeated take-back counts once", async () => {
	const { store, sets, hashes } = fakeStore();
	sets.set("who", new Set(["me"]));
	hashes.set("totals", { fire: 1 });
	await takeBack(store, "totals", "who", "fire", "me");
	assert.equal(await takeBack(store, "totals", "who", "fire", "me"), false);
	assert.equal(hashes.get("totals").fire, 0);
});

test("the total stops at 0", async () => {
	const { store, sets, hashes } = fakeStore();
	sets.set("who", new Set(["me"]));
	hashes.set("totals", { clap: 0 });
	await takeBack(store, "totals", "who", "clap", "me");
	assert.equal(hashes.get("totals").clap, 0);
});
