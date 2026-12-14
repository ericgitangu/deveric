import type { CSSProperties } from "react";

// The page title reveal (home name and section titles): letters start spread apart and invisible, then
// close in to normal spacing as they fade up.
//
// The original effect animated letter-spacing and line-height, which re-lays
// out the line every frame and shifts the content around it (CLS). Here each
// letter is offset with transform instead, by its distance from the centre of
// the word times the starting spread, which draws the same picture on the
// compositor with no layout work. Server-rendered and CSS only: no JS.
export function TrackingIn({
	text,
	className = "",
}: {
	text: string;
	className?: string;
}) {
	const chars = Array.from(text);
	const mid = (chars.length - 1) / 2;

	return (
		// Hidden from screen readers so they read the heading's label, not the
		// text letter by letter. Crawlers still see the plain text.
		<span aria-hidden="true" className={className}>
			{chars.map((char, i) =>
				char === " " ? (
					" "
				) : (
					<span
						key={i}
						className="inline-block animate-tracking-in"
						style={{ "--d": i - mid } as CSSProperties}
					>
						{char}
					</span>
				),
			)}
		</span>
	);
}
