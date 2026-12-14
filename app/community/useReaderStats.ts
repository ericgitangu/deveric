"use client";

import { useEffect, useState } from "react";

// Live reader numbers. useLiveReader is for the post a visitor has open: it
// counts them on arrival and checks them in every 30 seconds while the tab is
// visible, which is what keeps "reading now" true. useReaderStats is for
// lists of posts: it reads the counts and refreshes them every minute.

export type ReaderStats = { readers: number; live: number };

const BEAT_MS = 30_000;
const POLL_MS = 60_000;
const STOP_AFTER_MS = 30 * 60_000; // a tab left open all day stops checking in

const first = new Map<string, Promise<ReaderStats | null>>();

function beat(slug: string): Promise<ReaderStats | null> {
	return fetch("/api/community/readers", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ slug }),
	})
		.then((r) => (r.ok ? r.json() : null))
		.then((b) => (typeof b?.readers === "number" ? { readers: b.readers, live: Number(b.live) || 0 } : null))
		.catch(() => null);
}

/** The first check-in for a post, shared by everything on the page that waits on it. */
export function arrived(slug: string): Promise<ReaderStats | null> {
	let p = first.get(slug);
	if (!p) {
		p = beat(slug);
		first.set(slug, p);
	}
	return p;
}

export function useLiveReader(slug: string) {
	const [stats, setStats] = useState<ReaderStats | null>(null);
	useEffect(() => {
		let live = true;
		const started = Date.now();
		const keep = (s: ReaderStats | null) => live && s && setStats(s);
		arrived(slug).then(keep);
		const id = setInterval(() => {
			if (Date.now() - started > STOP_AFTER_MS) return clearInterval(id);
			if (document.visibilityState === "visible") beat(slug).then(keep);
		}, BEAT_MS);
		return () => {
			live = false;
			clearInterval(id);
		};
	}, [slug]);
	return stats;
}

type Lists = { posts: Record<string, ReaderStats>; total: ReaderStats | null };

export function useReaderStats(slugs: string[], withTotal = false): Lists {
	const [data, setData] = useState<Lists>({ posts: {}, total: null });
	const key = slugs.join(",");
	useEffect(() => {
		if (!(key || withTotal)) return;
		const ctrl = new AbortController();
		const url = `/api/community/readers?slugs=${key}${withTotal ? "&total=1" : ""}`;
		const load = () =>
			fetch(url, { signal: ctrl.signal })
				.then((r) => (r.ok ? r.json() : null))
				.then((b) => {
					if (!b?.readers) return;
					setData((d) => ({ posts: { ...d.posts, ...b.readers }, total: b.total ?? d.total }));
				})
				.catch(() => {});
		load();
		const started = Date.now();
		const id = setInterval(() => {
			if (Date.now() - started > STOP_AFTER_MS) return clearInterval(id);
			if (document.visibilityState === "visible") load();
		}, POLL_MS);
		return () => {
			ctrl.abort();
			clearInterval(id);
		};
	}, [key, withTotal]);
	return data;
}

export const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
