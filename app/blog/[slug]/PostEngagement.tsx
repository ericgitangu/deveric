"use client";

import { Brain, Eye, Flame, ThumbsUp } from "lucide-react";
import { useEffect, useState } from "react";
import { REACTION_LABELS, useReactions } from "@/community/useReactions";
import { REACTION_KINDS, type ReactionKind } from "@/lib/community/types";

// Readers and reactions on a post page. The page itself is static; these
// numbers load in the browser. The reader count is posted once per page load
// (shared by both spots that show it), and only then are reactions read, so a
// first-time visitor gets one anonymous id, not two.

const ICONS: Record<ReactionKind, typeof Flame> = { fire: Flame, clap: ThumbsUp, brain: Brain };
const calls = new Map<string, Promise<number | null>>();

function readers(slug: string): Promise<number | null> {
	let p = calls.get(slug);
	if (!p) {
		p = fetch("/api/community/readers", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ slug }),
		})
			.then((r) => (r.ok ? r.json() : null))
			.then((b) => (typeof b?.readers === "number" ? b.readers : null))
			.catch(() => null);
		calls.set(slug, p);
	}
	return p;
}

function useReaders(slug: string) {
	const [n, setN] = useState<number | null>(null);
	const [done, setDone] = useState(false);
	useEffect(() => {
		let live = true;
		readers(slug).then((v) => {
			if (!live) return;
			setN(v);
			setDone(true);
		});
		return () => {
			live = false;
		};
	}, [slug]);
	return { n, done };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "12 readers", for the post header. */
export function PostStats({ slug }: { slug: string }) {
	const { n } = useReaders(slug);
	if (n === null) return null;
	return (
		<p className="mt-3 inline-flex items-center gap-1.5 text-sm text-zinc-400">
			<Eye aria-hidden="true" className="h-4 w-4" />
			{plural(n, "reader", "readers")}
		</p>
	);
}

/** The reaction buttons under the post. */
export function PostReactions({ slug }: { slug: string }) {
	const { done } = useReaders(slug);
	const { counts, mine, react } = useReactions([slug], done);
	return (
		<div className="not-prose mt-12 flex flex-wrap items-center gap-3">
			<span className="text-sm text-zinc-600">Was this useful?</span>
			<div className="flex gap-2" role="group" aria-label="React to this post">
				{REACTION_KINDS.map((kind) => {
					const Icon = ICONS[kind];
					const pressed = !!mine[slug]?.includes(kind);
					const count = counts[slug]?.[kind] ?? 0;
					return (
						<button
							key={kind}
							type="button"
							aria-pressed={pressed}
							aria-label={`${REACTION_LABELS[kind]}: ${count}`}
							title={REACTION_LABELS[kind]}
							onClick={() => react(slug, kind)}
							className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium tabular-nums transition-colors ${
								pressed
									? "border-zinc-900 bg-zinc-900 text-white"
									: "border-zinc-300 text-zinc-700 hover:border-zinc-500 hover:bg-zinc-100"
							}`}
						>
							<Icon aria-hidden="true" className="h-4 w-4" />
							<span className="hidden sm:inline">{REACTION_LABELS[kind]}</span>
							<span>{count}</span>
						</button>
					);
				})}
			</div>
		</div>
	);
}
