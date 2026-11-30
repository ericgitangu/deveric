"use client";

import { Search } from "lucide-react";
import { openSiteSearch } from "./openSiteSearch";
import { ShortcutHint } from "./ShortcutHint";

// A search box that is really a button: it opens the site-wide palette
// (CommandPalette) rather than searching in place, so there is one search
// experience everywhere. A letter typed while it has focus is carried into
// the palette, so it behaves like the field it looks like.
export function SearchTrigger({ label = "Search projects, posts and pages" }: { label?: string }) {
	return (
		<button
			type="button"
			onClick={() => openSiteSearch()}
			onKeyDown={(e) => {
				if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && e.key !== " ") {
					e.preventDefault();
					openSiteSearch({ query: e.key });
				}
			}}
			className="group flex w-full items-center gap-3 h-12 px-4 text-left duration-150 border rounded-xl bg-zinc-900/60 backdrop-blur border-zinc-700 text-zinc-500 hover:border-zinc-500 hover:text-zinc-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
		>
			<Search className="w-5 h-5 shrink-0" aria-hidden="true" />
			<span className="flex-1 truncate text-sm sm:text-base">{label}</span>
			<ShortcutHint className="hidden sm:inline-block" />
		</button>
	);
}
