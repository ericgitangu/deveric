"use client";

import { createContext, useContext } from "react";
import { ReaderBadge } from "@/community/ReaderBadge";
import { useReaderStats } from "@/community/useReaderStats";

// Reader numbers for the blog index: one request for the posts on this page
// plus the blog-wide totals, refreshed every minute, shared by the hero line
// and each card.

const Ctx = createContext<ReturnType<typeof useReaderStats>>({ posts: {}, total: null });

export function BlogReaders({ slugs, children }: { slugs: string[]; children: React.ReactNode }) {
	return <Ctx.Provider value={useReaderStats(slugs, true)}>{children}</Ctx.Provider>;
}

/** "1,204 readers · 3 reading now" across every post. */
export function BlogTotals() {
	const { total } = useContext(Ctx);
	return (
		<p className="mb-10 min-h-[1.75rem] text-center animate-fade-in">
			<ReaderBadge
				stats={total}
				className="justify-center rounded-full border border-zinc-700 bg-zinc-900/60 px-3 py-1 text-sm text-zinc-300"
			/>
		</p>
	);
}

export function CardReaders({ slug }: { slug: string }) {
	const { posts } = useContext(Ctx);
	return <ReaderBadge stats={posts[slug]} className="mt-3 text-xs text-zinc-500" />;
}
