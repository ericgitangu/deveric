"use client";

import { Eye } from "lucide-react";
import { plural, type ReaderStats } from "./useReaderStats";

// "128 readers · 3 reading now", with a pulsing dot while anyone is on it.
// Colours come from the parent, so it sits on dark and light backgrounds.
export function ReaderBadge({
	stats,
	className = "",
	noun = ["reader", "readers"],
}: {
	stats: ReaderStats | null | undefined;
	className?: string;
	noun?: [string, string];
}) {
	if (!stats) return null;
	return (
		<span className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums ${className}`}>
			<span className="inline-flex items-center gap-1.5">
				<Eye aria-hidden="true" className="h-4 w-4" />
				{plural(stats.readers, noun[0], noun[1])}
			</span>
			{stats.live > 0 ? (
				<span className="inline-flex items-center gap-1.5">
					<span aria-hidden="true">·</span>
					<span className="relative inline-flex h-2 w-2" aria-hidden="true">
						<span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
						<span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
					</span>
					{stats.live.toLocaleString("en-US")} reading now
				</span>
			) : null}
		</span>
	);
}
