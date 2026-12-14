import { TechIcon } from "@/components/TechIcon";
import { facet, type Facet } from "@/lib/projects/taxonomy";

const MAX = 6;

/** Languages, then frameworks, as small marks under a project card. */
export function TechRow({
	languages,
	frameworks,
	className = "",
}: {
	languages?: string[];
	frameworks?: string[];
	className?: string;
}) {
	const items = [
		...(languages ?? []).map((id) => facet("lang", id)),
		...(frameworks ?? []).map((id) => facet("fw", id)),
	].filter((f): f is Facet => Boolean(f));
	if (items.length === 0) return null;
	const shown = items.slice(0, MAX);
	const rest = items.length - shown.length;
	return (
		<div className={`flex flex-wrap items-center gap-2.5 ${className}`}>
			<span className="sr-only">Built with {listNames(items.map((f) => f.name))}.</span>
			{shown.map((f) => (
				<span key={`${f.group}:${f.id}`} title={f.name} className="inline-flex">
					<TechIcon facet={f} size={16} />
				</span>
			))}
			{rest > 0 ? (
				<span aria-hidden="true" title={items.slice(MAX).map((f) => f.name).join(", ")} className="text-xs text-zinc-500">
					+{rest}
				</span>
			) : null}
		</div>
	);
}

function listNames(names: string[]): string {
	if (names.length < 2) return names.join("");
	return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
