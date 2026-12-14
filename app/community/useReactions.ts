"use client";

import { useCallback, useEffect, useState } from "react";
import { toggleLocal } from "@/lib/community/reaction-toggle";
import { type ReactionCounts, type ReactionKind } from "@/lib/community/types";

// Shared by the community feed and each post page. Totals and "which ones
// did I give" both come from the server, so every visitor sees the same
// numbers and a reaction stays pressed on later visits. A second tap on a
// pressed reaction takes it back.

const ZERO: ReactionCounts = { fire: 0, clap: 0, brain: 0 };

export const REACTION_LABELS: Record<ReactionKind, string> = {
	fire: "Hot fix",
	clap: "Useful",
	brain: "Learned something",
};

export function useReactions(slugs: string[], ready = true) {
	const [counts, setCounts] = useState<Record<string, ReactionCounts>>({});
	const [mine, setMine] = useState<Record<string, ReactionKind[]>>({});
	const key = slugs.join(",");

	useEffect(() => {
		if (!(ready && key)) return;
		const ctrl = new AbortController();
		fetch(`/api/community/react?slugs=${key}`, { signal: ctrl.signal })
			.then((r) => (r.ok ? r.json() : null))
			.then((b) => {
				if (b?.reactions) setCounts((c) => ({ ...c, ...b.reactions }));
				if (b?.mine) setMine((m) => ({ ...m, ...b.mine }));
			})
			.catch(() => {});
		return () => ctrl.abort();
	}, [key, ready]);

	const react = useCallback(
		async (slug: string, kind: ReactionKind) => {
			const before = { counts: counts[slug] ?? ZERO, mine: mine[slug] ?? [] };
			const next = toggleLocal(before.counts, before.mine, kind);
			setMine((m) => ({ ...m, [slug]: next.mine }));
			setCounts((c) => ({ ...c, [slug]: next.counts }));
			try {
				const res = await fetch("/api/community/react", {
					method: next.giving ? "POST" : "DELETE",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ slug, kind }),
				});
				const body = await res.json();
				if (!(res.ok && body.counts)) throw new Error(String(res.status));
				setCounts((c) => ({ ...c, [slug]: body.counts }));
				if (Array.isArray(body.mine)) setMine((m) => ({ ...m, [slug]: body.mine }));
			} catch {
				setCounts((c) => ({ ...c, [slug]: before.counts }));
				setMine((m) => ({ ...m, [slug]: before.mine }));
			}
		},
		[counts, mine],
	);

	return { counts, mine, react };
}
