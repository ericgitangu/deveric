"use client";

import { Brain, Flame, ThumbsUp } from "lucide-react";
import { useEffect, useState } from "react";
import { ReaderBadge } from "@/community/ReaderBadge";
import { REACTION_LABELS, useReactions } from "@/community/useReactions";
import { arrived, useLiveReader } from "@/community/useReaderStats";
import { REACTION_KINDS, type ReactionKind } from "@/lib/community/types";

// Readers and reactions on a post page. The page itself is static; these
// numbers load in the browser. Reactions are read only after the first reader
// check-in returns, so a first-time visitor gets one anonymous id, not two.

const ICONS: Record<ReactionKind, typeof Flame> = { fire: Flame, clap: ThumbsUp, brain: Brain };

/** "12 readers · 2 reading now", for the post header. Updates every 30 seconds. */
export function PostStats({ slug }: { slug: string }) {
	const stats = useLiveReader(slug);
	return (
		<p className="mt-4 min-h-[1.5rem]">
			<ReaderBadge
				stats={stats}
				className="rounded-full border border-zinc-700 bg-zinc-900/60 px-3 py-1 text-sm text-zinc-300"
			/>
		</p>
	);
}

function useArrived(slug: string) {
	const [done, setDone] = useState(false);
	useEffect(() => {
		let live = true;
		arrived(slug).then(() => live && setDone(true));
		return () => {
			live = false;
		};
	}, [slug]);
	return done;
}

/** The reaction buttons under the post. */
export function PostReactions({ slug }: { slug: string }) {
	const done = useArrived(slug);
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
