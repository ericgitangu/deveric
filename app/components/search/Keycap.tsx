"use client";

import React, { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** True on Apple platforms. The server snapshot is true, so server and client
 *  HTML agree; the client value applies right after hydration, with no
 *  mount effect. */
export function useIsMac(): boolean {
	return useSyncExternalStore(
		noopSubscribe,
		() => /Mac|iPhone|iPad|iPod/.test(navigator.userAgent),
		() => true,
	);
}

/** One physical key: a darker bottom edge so it reads as a key, not a tag. */
export function Keycap({
	children,
	label,
	className = "",
}: {
	children: React.ReactNode;
	/** Spoken name when the glyph alone is ambiguous (e.g. "Command"). */
	label?: string;
	className?: string;
}) {
	return (
		<kbd
			aria-label={label}
			className={`inline-flex h-[1.375rem] min-w-[1.375rem] items-center justify-center rounded-[5px] border border-zinc-700 border-b-zinc-600 bg-zinc-800/90 px-1.5 font-sans text-[11px] font-medium leading-none text-zinc-300 shadow-[inset_0_-1px_0_rgba(0,0,0,0.45)] ${className}`}
		>
			{children}
		</kbd>
	);
}

/** ⌘ on Apple platforms, Ctrl elsewhere. */
export function ModKey() {
	const mac = useIsMac();
	return <Keycap label={mac ? "Command" : "Control"}>{mac ? "⌘" : "Ctrl"}</Keycap>;
}
