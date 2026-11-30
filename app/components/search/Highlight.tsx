import React from "react";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Wraps the matched terms in <mark>. Terms are whole document words from the
 * search engine (lowercased), so only whole words are marked: "an" must not
 * light up inside "Gitangu".
 */
export function Highlight({ text, terms }: { text: string; terms: string[] }) {
	const usable = terms.filter((t) => t.length >= 2).sort((a, b) => b.length - a.length);
	if (usable.length === 0) return <>{text}</>;
	const pattern = new RegExp(`\\b(${usable.map(escape).join("|")})\\b`, "gi");
	const parts = text.split(pattern);
	return (
		<>
			{parts.map((part, i) =>
				// split() with one capture group puts matches at odd indexes.
				i % 2 === 1 ? (
					<mark key={i} className="rounded-sm bg-blue-500/25 px-0.5 text-zinc-50">
						{part}
					</mark>
				) : (
					<React.Fragment key={i}>{part}</React.Fragment>
				),
			)}
		</>
	);
}
