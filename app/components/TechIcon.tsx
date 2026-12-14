import type { Facet } from "@/lib/projects/taxonomy";

// One mark from /icons/tech.svg (a single cached sprite), tinted with the
// brand colour. Decorative: whatever shows it also prints the name.
export function TechIcon({
	facet,
	size = 16,
	className = "",
}: {
	facet: Facet;
	size?: number;
	className?: string;
}) {
	if (!facet.icon) {
		// No compact official mark (Axum, Zustand): a two-letter monogram.
		return (
			<span
				aria-hidden="true"
				className={`inline-grid shrink-0 place-items-center rounded-[4px] border font-mono font-semibold leading-none ${className}`}
				style={{
					width: size,
					height: size,
					fontSize: Math.max(7, Math.round(size * 0.48)),
					color: facet.color,
					borderColor: "currentColor",
				}}
			>
				{facet.name.slice(0, 2)}
			</span>
		);
	}
	return (
		<svg
			aria-hidden="true"
			focusable="false"
			width={size}
			height={size}
			className={`shrink-0 ${className}`}
			style={{ color: facet.color }}
		>
			<use href={`/icons/tech.svg#${facet.icon}`} />
		</svg>
	);
}
