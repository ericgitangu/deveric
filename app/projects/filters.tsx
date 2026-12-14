"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { Card } from "@/components/card";
import { TechIcon } from "@/components/TechIcon";
import { ListSearch } from "@/components/search/ListSearch";
import {
	applySelection,
	emptySelection,
	facetCounts,
	isEmpty,
	parseSelection,
	selectedCount,
	toggle,
	writeSelection,
	type Group,
	type Selection,
} from "@/lib/projects/filtering";
import { FACETS, GROUPS, facet, type Facet } from "@/lib/projects/taxonomy";
import { Article, type ProjectCardData } from "./article";

export type FilterProject = ProjectCardData & {
	views: number;
	/** "group:id" keys, from projectTagKeys(). */
	tags: string[];
};

type Props = {
	/** Every project, in display order. */
	projects: FilterProject[];
	/** The server-rendered page of the listing, shown when nothing is filtered. */
	children: React.ReactNode;
};

const ORDER = new Map(FACETS.map((f, i) => [`${f.group}:${f.id}`, i]));
const known = (g: Group, id: string) => Boolean(facet(g, id));
const order = (g: Group, id: string) => ORDER.get(`${g}:${id}`) ?? 0;

// Languages, frameworks and architecture, on top of the listing's search.
// Selections live in ?lang=&fw=&arch= next to ?q=, written with
// history.replaceState like the search, so a filtered view is a link that can
// be shared and the static page never reads search params on the server.
export function ProjectFilters({ projects, children }: Props) {
	const [sel, setSel] = useState<Selection>(emptySelection);
	const [open, setOpen] = useState<Group | null>(null);
	const hydrated = useRef(false);
	const baseId = useId();

	useEffect(() => {
		const parsed = parseSelection(new URLSearchParams(window.location.search), known, order);
		if (!isEmpty(parsed)) setSel(parsed);
		hydrated.current = true;
	}, []);

	useEffect(() => {
		if (!hydrated.current) return;
		const url = new URL(window.location.href);
		writeSelection(url.searchParams, sel);
		if (url.href !== window.location.href) {
			window.history.replaceState(window.history.state, "", url.href);
		}
	}, [sel]);

	useEffect(() => {
		if (!open) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setOpen(null);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [open]);

	const passing = useMemo(() => applySelection(projects, sel), [projects, sel]);
	const passingSlugs = useMemo(() => new Set(passing.map((p) => p.slug)), [passing]);

	// How many projects carry each tag. Tags nobody carries stay hidden, and the
	// panels list the rest most used first, an order that holds while counts move.
	const present = useMemo(() => {
		const totals = new Map<string, number>();
		for (const p of projects) for (const k of p.tags) totals.set(k, (totals.get(k) ?? 0) + 1);
		return totals;
	}, [projects]);

	const flip = useCallback((g: Group, id: string) => setSel((s) => toggle(s, g, id, order)), []);
	const clear = useCallback(() => setSel(emptySelection()), []);
	const active = !isEmpty(sel);

	const renderBar = (shown: ReadonlySet<string> | null) => (
		<FilterBar
			baseId={baseId}
			projects={shown ? projects.filter((p) => shown.has(p.slug)) : projects}
			present={present}
			sel={sel}
			open={open}
			setOpen={setOpen}
			flip={flip}
			clear={clear}
		/>
	);

	return (
		<ListSearch
			scope="project"
			noun="projects"
			total={projects.length}
			filter={{
				renderBar,
				active,
				accept: (slug) => passingSlugs.has(slug),
				matching: passing.length,
				clear,
				filtered: <FilteredGrid projects={passing} clear={clear} />,
			}}
		>
			{children}
		</ListSearch>
	);
}

function FilterBar({
	baseId,
	projects,
	present,
	sel,
	open,
	setOpen,
	flip,
	clear,
}: {
	baseId: string;
	projects: FilterProject[];
	present: ReadonlyMap<string, number>;
	sel: Selection;
	open: Group | null;
	setOpen: (g: Group | null) => void;
	flip: (g: Group, id: string) => void;
	clear: () => void;
}) {
	const counts = useMemo(() => facetCounts(projects, sel), [projects, sel]);
	const n = selectedCount(sel);
	const panelId = `${baseId}-panel`;
	const openGroup = GROUPS.find((g) => g.key === open);
	// Options that match nothing go last. Picking within a panel never changes
	// that panel's own counts, so nothing moves under the pointer.
	const facets = openGroup
		? FACETS.filter((f) => f.group === openGroup.key && present.has(`${f.group}:${f.id}`)).sort((a, b) => {
				const ka = `${a.group}:${a.id}`;
				const kb = `${b.group}:${b.id}`;
				const live = (f: Facet, k: string) => (counts.get(k) || sel[f.group].includes(f.id) ? 0 : 1);
				return (
					live(a, ka) - live(b, kb) ||
					(present.get(kb) ?? 0) - (present.get(ka) ?? 0) ||
					order(a.group, a.id) - order(b.group, b.id)
				);
			})
		: [];

	return (
		<div role="group" aria-label="Filter projects">
			<div className="flex flex-wrap items-center justify-center gap-2">
				{GROUPS.map((g) => {
					const on = sel[g.key].length;
					const expanded = open === g.key;
					return (
						<button
							key={g.key}
							type="button"
							aria-expanded={expanded}
							aria-controls={expanded ? panelId : undefined}
							onClick={() => setOpen(expanded ? null : g.key)}
							className={`inline-flex items-center gap-1.5 h-9 px-3 text-sm rounded-lg border duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
								expanded || on
									? "border-zinc-500 bg-zinc-800 text-zinc-100"
									: "border-zinc-700 bg-zinc-900/70 text-zinc-300 hover:border-zinc-500 hover:text-zinc-100"
							}`}
						>
							{g.label}
							{on ? (
								<span className="grid min-w-[1.25rem] h-5 px-1 text-xs rounded-full place-items-center bg-zinc-100 text-zinc-900">
									{on}
								</span>
							) : null}
							<ChevronDown
								aria-hidden="true"
								className={`w-4 h-4 text-zinc-500 duration-150 ${expanded ? "rotate-180" : ""}`}
							/>
						</button>
					);
				})}
				{n > 0 ? (
					<button
						type="button"
						onClick={clear}
						className="h-9 px-3 text-sm rounded-lg text-zinc-400 hover:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
					>
						Clear all
					</button>
				) : null}
			</div>

			{openGroup ? (
				<div
					id={panelId}
					role="region"
					aria-label={openGroup.label}
					key={openGroup.key}
					className="p-3 mt-3 border rounded-xl border-zinc-800 bg-zinc-900/80 backdrop-blur motion-safe:animate-panel-in"
				>
					{openGroup.key === "arch" ? (
						<ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
							{facets.map((f) => (
								<li key={f.id}>
									<ArchTile
										f={f}
										on={sel.arch.includes(f.id)}
										count={counts.get(`arch:${f.id}`) ?? 0}
										onClick={() => flip("arch", f.id)}
									/>
								</li>
							))}
						</ul>
					) : (
						<ul className="flex flex-wrap justify-center gap-2">
							{facets.map((f) => (
								<li key={f.id}>
									<Chip
										f={f}
										on={sel[openGroup.key].includes(f.id)}
										count={counts.get(`${f.group}:${f.id}`) ?? 0}
										onClick={() => flip(openGroup.key, f.id)}
									/>
								</li>
							))}
						</ul>
					)}
				</div>
			) : null}

			{n > 0 ? (
				<ul aria-label="Active filters" className="flex flex-wrap justify-center gap-2 mt-3">
					{GROUPS.flatMap((g) =>
						sel[g.key].map((id) => {
							const f = facet(g.key, id);
							if (!f) return null;
							return (
								<li key={`${g.key}:${id}`}>
									<button
										type="button"
										onClick={() => flip(g.key, id)}
										className="inline-flex items-center gap-1.5 h-7 pl-2 pr-1.5 text-xs rounded-full border border-zinc-600 bg-zinc-800/80 text-zinc-200 hover:border-zinc-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
									>
										<TechIcon facet={f} size={14} />
										{f.name}
										<X aria-hidden="true" className="w-3.5 h-3.5 text-zinc-400" />
										<span className="sr-only">(remove filter)</span>
									</button>
								</li>
							);
						}),
					)}
				</ul>
			) : null}
		</div>
	);
}

function Chip({
	f,
	on,
	count,
	onClick,
}: {
	f: Facet;
	on: boolean;
	count: number;
	onClick: () => void;
}) {
	const empty = count === 0 && !on;
	return (
		<button
			type="button"
			aria-pressed={on}
			disabled={empty}
			onClick={onClick}
			style={on ? tint(f.color) : undefined}
			className={`inline-flex items-center gap-2 h-9 pl-2.5 pr-2 text-sm rounded-lg border duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 disabled:opacity-40 disabled:cursor-not-allowed ${
				on
					? "border-zinc-300 bg-zinc-100/10 text-white"
					: "border-zinc-800 bg-black/30 text-zinc-300 hover:border-zinc-500 hover:bg-zinc-800/60 hover:text-zinc-100"
			}`}
		>
			<TechIcon facet={f} size={16} />
			<span>{f.name}</span>
			<Count n={count} on={on} />
		</button>
	);
}

function ArchTile({
	f,
	on,
	count,
	onClick,
}: {
	f: Facet;
	on: boolean;
	count: number;
	onClick: () => void;
}) {
	const empty = count === 0 && !on;
	return (
		<button
			type="button"
			aria-pressed={on}
			disabled={empty}
			onClick={onClick}
			className={`group flex items-start w-full h-full gap-3 p-3 text-left rounded-lg border duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 disabled:opacity-40 disabled:cursor-not-allowed ${
				on
					? "border-zinc-300 bg-zinc-100/10"
					: "border-zinc-800 bg-black/30 hover:border-zinc-500 hover:bg-zinc-800/60"
			}`}
		>
			<span
				className={`grid shrink-0 p-1.5 rounded-md ring-1 ring-inset duration-150 place-items-center ${
					on ? "bg-white/10 ring-white/25" : "bg-white/[0.04] ring-white/10 group-hover:ring-white/20"
				}`}
			>
				<TechIcon facet={f} size={28} className={on ? "!text-zinc-100" : ""} />
			</span>
			<span className="min-w-0">
				<span className="flex items-center gap-2">
					<span className={`text-sm font-medium ${on ? "text-white" : "text-zinc-200"}`}>{f.name}</span>
					<Count n={count} on={on} />
				</span>
				{f.blurb ? <span className="block mt-0.5 text-xs leading-5 text-zinc-500">{f.blurb}</span> : null}
			</span>
		</button>
	);
}

function FilteredGrid({ projects, clear }: { projects: FilterProject[]; clear: () => void }) {
	if (projects.length === 0) {
		return (
			<div className="py-12 text-center">
				<p className="text-zinc-300">No project uses all of these together.</p>
				<p className="mt-2 text-sm text-zinc-500">
					Remove one to widen it, or{" "}
					<button
						type="button"
						onClick={clear}
						className="underline rounded text-zinc-200 underline-offset-4 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
					>
						clear the filters
					</button>
					.
				</p>
			</div>
		);
	}
	return (
		<div className="grid grid-cols-1 gap-4 mx-auto lg:mx-0 md:grid-cols-3">
			{[0, 1, 2].map((column) => (
				<div key={column} className="grid content-start grid-cols-1 gap-4">
					{projects
						.filter((_, i) => i % 3 === column)
						.map((p) => (
							<Card key={p.slug}>
								<Article project={p} views={p.views} />
							</Card>
						))}
				</div>
			))}
		</div>
	);
}

// The selected chip takes its brand colour. Where color-mix isn't supported
// the inline values are dropped and the neutral selected style stays.
function tint(color: string): React.CSSProperties {
	return {
		borderColor: `color-mix(in srgb, ${color} 65%, transparent)`,
		backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`,
	};
}

function Count({ n, on }: { n: number; on: boolean }) {
	return (
		<span
			className={`min-w-[1.25rem] px-1.5 text-center text-xs leading-5 rounded-md tabular-nums ${
				on ? "bg-white/15 text-zinc-100" : "bg-white/5 text-zinc-400"
			}`}
		>
			{n}
		</span>
	);
}
