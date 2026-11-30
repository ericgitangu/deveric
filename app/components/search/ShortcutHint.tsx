"use client";

import { useEffect, useState } from "react";

/** "⌘K" on Apple platforms, "Ctrl K" elsewhere. Decided after mount to keep SSR stable. */
export function ShortcutHint({ className = "" }: { className?: string }) {
	const [mac, setMac] = useState(true);
	useEffect(() => {
		setMac(/Mac|iPhone|iPad|iPod/.test(navigator.userAgent));
	}, []);
	return (
		<kbd
			className={`rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-0.5 font-sans text-[11px] leading-none text-zinc-400 ${className}`}
		>
			{mac ? "⌘K" : "Ctrl K"}
		</kbd>
	);
}
