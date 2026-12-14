import type { ReactionCounts, ReactionKind } from "./types";

// The parts of giving and taking back a reaction that don't need Redis or
// React, kept here so they can be tested on their own.

/** What a tap on one reaction does to the numbers on screen, before the server answers. */
export function toggleLocal(counts: ReactionCounts, mine: ReactionKind[], kind: ReactionKind) {
	const giving = !mine.includes(kind);
	return {
		giving,
		mine: giving ? [...mine, kind] : mine.filter((k) => k !== kind),
		counts: { ...counts, [kind]: Math.max(0, counts[kind] + (giving ? 1 : -1)) },
	};
}

/** The few Redis calls that taking a reaction back needs. */
export type TakeBackStore = {
	srem(key: string, member: string): Promise<number>;
	hincrby(key: string, field: string, by: number): Promise<number>;
	hset(key: string, values: Record<string, number>): Promise<unknown>;
};

/**
 * Takes back one visitor's reaction. The total goes down only when this
 * visitor had given it, so a repeated or forged request can't lower anyone
 * else's, and it never goes below 0.
 */
export async function takeBack(
	store: TakeBackStore,
	totalsKey: string,
	whoKey: string,
	kind: ReactionKind,
	who: string,
): Promise<boolean> {
	const removed = await store.srem(whoKey, who);
	if (removed !== 1) return false;
	const left = await store.hincrby(totalsKey, kind, -1);
	if (left < 0) await store.hset(totalsKey, { [kind]: 0 });
	return true;
}
