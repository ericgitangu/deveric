"use client";

import { useRouter } from "next/navigation";
import React, {
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useHapticSnackbar } from "@/context/HapticSnackbarContext";
import { useSiteSearch } from "@/hooks/useSiteSearch";
import type { SearchHit } from "@/lib/search/engine";
import type { SearchDocType } from "@/lib/search/types";
import { Highlight } from "./Highlight";
import { Keycap, ModKey } from "./Keycap";
import { OPEN_SITE_SEARCH, type OpenSiteSearchDetail } from "./openSiteSearch";
import { ACTIONS, GO_TO, type GoTo, type PaletteAction, matchActions } from "./paletteData";

// Site-wide search and commands, mounted once in the root layout.
//
// Design: the query is set as a headline in the site's display face (an
// outlined "Search" ghost when empty, like the page titles); the active row
// carries the same blue spotlight the project cards use for the pointer; a
// preview shows the active result's sections, and → walks into them so Enter
// can land on the exact section. Blue only ever means "you are here".
//
// Keys, anywhere on the site:  ⌘K / Ctrl K  toggle · /  open · ?  shortcut
// sheet · G then H/A/P/B/J/C/F  go to a page.
// Keys, in the palette:  ↑ ↓ move · Enter open · ⌘/Ctrl Enter new tab ·
// → / ← sections · Tab / Shift Tab scope · Esc back, clear, close.

type Scope = "all" | SearchDocType;

const SCOPES: { id: Scope; label: string }[] = [
	{ id: "all", label: "All" },
	{ id: "project", label: "Projects" },
	{ id: "post", label: "Posts" },
	{ id: "page", label: "Pages" },
];

const GROUP_LABEL: Record<SearchDocType, string> = {
	page: "Pages",
	project: "Projects",
	post: "Blog posts",
};

const KIND_LABEL: Record<SearchDocType, string> = {
	page: "Page",
	project: "Project",
	post: "Blog post",
};

const OPEN_LABEL: Record<SearchDocType, string> = {
	page: "Go to page",
	project: "Open project",
	post: "Read post",
};

// useLayoutEffect on the client (measure before paint), useEffect during SSR.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const CHORDS = new Map(GO_TO.filter((g) => g.chord).map((g) => [g.chord as string, g]));
const CHORD_WINDOW_MS = 1200;

type Row =
	| { kind: "hit"; key: string; group: string; hit: SearchHit }
	| { kind: "goto"; key: string; group: string; item: GoTo }
	| { kind: "action"; key: string; group: string; action: PaletteAction };

function isTyping(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	return (
		target.isContentEditable ||
		["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
	);
}

/**
 * Clipboard API first; then the legacy execCommand path, which in-app
 * browsers (e.g. social apps' webviews) that deny clipboard-write still
 * allow during a key press or click.
 */
async function copyText(text: string, host: HTMLElement | null): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		// Fall through to execCommand.
	}
	const area = document.createElement("textarea");
	area.value = text;
	area.setAttribute("readonly", "");
	area.style.position = "fixed";
	area.style.opacity = "0";
	(host ?? document.body).appendChild(area);
	area.select();
	try {
		return document.execCommand("copy");
	} catch {
		return false;
	} finally {
		area.remove();
	}
}

function formatDate(iso: string): string {
	return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(
		new Date(iso),
	);
}

export function CommandPalette() {
	const router = useRouter();
	const { showSnackbar } = useHapticSnackbar();
	const dialogRef = useRef<HTMLDialogElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const listRef = useRef<HTMLDivElement>(null);
	const listInnerRef = useRef<HTMLDivElement>(null);
	const [spot, setSpot] = useState<{ top: number; height: number } | null>(null);
	const [active, setActive] = useState(0);
	const [scope, setScope] = useState<Scope>("all");
	const [focus, setFocus] = useState<"results" | "sections">("results");
	const [sectionIdx, setSectionIdx] = useState(0);
	const [showKeys, setShowKeys] = useState(false);
	const [chordPending, setChordPending] = useState(false);
	const chordAt = useRef(0);
	const search = useSiteSearch("all", { limit: 50, relatedLimit: 6 });
	const { query, setQuery, prepare, status, matches, related, relatedPending, getDoc } = search;
	const baseId = useId();

	const resetFocus = () => {
		setActive(0);
		setFocus("results");
		setSectionIdx(0);
	};

	const show = useCallback(
		(opts: { query?: string; keys?: boolean } = {}) => {
			const dialog = dialogRef.current;
			if (!dialog) return;
			if (typeof opts.query === "string") setQuery(opts.query);
			// Scope tabs only show with a query; a hidden scope must not linger.
			setScope("all");
			setShowKeys(Boolean(opts.keys));
			setActive(0);
			setFocus("results");
			prepare();
			if (!dialog.open) dialog.showModal();
			inputRef.current?.focus();
			if (typeof opts.query === "string") {
				// A handed-over query (a letter typed on a SearchTrigger, a list's
				// empty state) is continued, not replaced: caret to the end once
				// React has rendered the new value.
				requestAnimationFrame(() => {
					const el = inputRef.current;
					if (el) el.setSelectionRange(el.value.length, el.value.length);
				});
			} else {
				// Select now (showModal has already focused the input) so a key
				// pressed in the same frame replaces the last query instead of
				// appending to it. Not again on the next frame: that re-selected
				// text typed in between, and → then saw a selection, not the end.
				inputRef.current?.select();
			}
		},
		[prepare, setQuery],
	);

	const close = useCallback(() => {
		dialogRef.current?.close();
	}, []);

	const go = useCallback(
		(url: string, newTab: boolean) => {
			if (newTab) {
				window.open(url, "_blank", "noopener,noreferrer");
				return;
			}
			close();
			router.push(url);
		},
		[close, router],
	);

	// Global keys: ⌘K / Ctrl K, "/", "?", and "G then <letter>".
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			const open = dialogRef.current?.open ?? false;
			if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") {
				e.preventDefault();
				if (open) close();
				else show();
				return;
			}
			if (open || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
			if (e.key === "/") {
				e.preventDefault();
				show();
				return;
			}
			if (e.key === "?") {
				e.preventDefault();
				show({ keys: true });
				return;
			}
			const key = e.key.toLowerCase();
			if (chordAt.current && Date.now() - chordAt.current < CHORD_WINDOW_MS) {
				chordAt.current = 0;
				setChordPending(false);
				const target = CHORDS.get(key);
				if (target) {
					e.preventDefault();
					router.push(target.url);
				}
				return;
			}
			if (key === "g" && !e.shiftKey) {
				chordAt.current = Date.now();
				setChordPending(true);
			}
		};
		const onOpen = (e: Event) => show({ query: (e as CustomEvent<OpenSiteSearchDetail>).detail?.query });
		window.addEventListener("keydown", onKey);
		window.addEventListener(OPEN_SITE_SEARCH, onOpen);
		return () => {
			window.removeEventListener("keydown", onKey);
			window.removeEventListener(OPEN_SITE_SEARCH, onOpen);
		};
	}, [show, close, router]);

	// The "G then …" hint disappears when the window to finish it closes.
	useEffect(() => {
		if (!chordPending) return;
		const t = setTimeout(() => {
			chordAt.current = 0;
			setChordPending(false);
		}, CHORD_WINDOW_MS);
		return () => clearTimeout(t);
	}, [chordPending]);

	const counts = useMemo(() => {
		const c: Record<Scope, number> = { all: matches.length, project: 0, post: 0, page: 0 };
		for (const h of matches) c[h.doc.type] += 1;
		return c;
	}, [matches]);

	const rows: Row[] = useMemo(() => {
		if (!search.active) {
			return [
				...GO_TO.map((item) => ({ kind: "goto" as const, key: `goto:${item.url}`, group: "Go to", item })),
				...ACTIONS.map((action) => ({ kind: "action" as const, key: `action:${action.id}`, group: "Actions", action })),
			];
		}
		const inScope = (h: SearchHit) => scope === "all" || h.doc.type === scope;
		const hits = matches.filter(inScope);
		// Groups follow their best hit, so the most relevant kind leads.
		const order = [...new Set(hits.map((h) => h.doc.type))];
		const grouped = order.flatMap((type) =>
			hits
				.filter((h) => h.doc.type === type)
				.slice(0, scope === "all" ? 8 : 30)
				.map((hit) => ({ kind: "hit" as const, key: hit.doc.id, group: GROUP_LABEL[type], hit })),
		);
		const actions = scope === "all"
			? matchActions(query).map((action) => ({ kind: "action" as const, key: `action:${action.id}`, group: "Actions", action }))
			: [];
		const rel = related.filter(inScope).map((hit) => ({
			kind: "hit" as const,
			key: `related:${hit.doc.id}`,
			group: "Related by topic",
			hit,
		}));
		return [...actions, ...grouped, ...rel];
	}, [search.active, matches, related, scope, query]);

	const activeRow: Row | undefined = rows[active];
	const activeDoc =
		activeRow?.kind === "hit"
			? activeRow.hit.doc
			: activeRow?.kind === "goto"
			  ? getDoc(activeRow.item.docId)
			  : undefined;
	const sections = useMemo(
		() =>
			activeRow?.kind === "hit"
				? activeRow.hit.doc.sections
						.map((s, index) => ({ ...s, index }))
						.filter((s): s is typeof s & { heading: string; anchor: string } => Boolean(s.heading && s.anchor))
				: [],
		[activeRow],
	);
	const matchSection = activeRow?.kind === "hit" ? activeRow.hit.section : null;

	// Keep the active index valid as results change underneath it.
	useEffect(() => {
		setActive((i) => (rows.length === 0 ? 0 : Math.min(i, rows.length - 1)));
	}, [rows.length]);

	// Leave the sections when the active result changes.
	useEffect(() => {
		setFocus("results");
	}, [activeRow?.key]);

	// The spotlight glides to the active row (CSS transition; none under
	// prefers-reduced-motion).
	useIsoLayoutEffect(() => {
		const row = listInnerRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
		if (!row) {
			setSpot(null);
			return;
		}
		setSpot({ top: row.offsetTop, height: row.offsetHeight });
		row.scrollIntoView({ block: "nearest" });
	}, [active, rows]);

	// Keep the selected section visible in the preview pane.
	useEffect(() => {
		if (focus !== "sections") return;
		document.getElementById(`${baseId}-section-${sectionIdx}`)?.scrollIntoView({ block: "nearest" });
	}, [focus, sectionIdx, baseId]);

	const run = async (row: Row, newTab: boolean, anchor?: string) => {
		if (row.kind === "hit") return go(anchor ? `${row.hit.doc.url}#${anchor}` : row.hit.doc.url, newTab);
		if (row.kind === "goto") return go(row.item.url, newTab);
		const action = row.action;
		if (action.kind === "external") {
			window.open(action.value, "_blank", "noopener,noreferrer");
			return close();
		}
		if (action.kind === "internal") return go(action.value, newTab);
		// Copy while the dialog is still open: the page behind a modal is
		// inert, so the fallback's textarea has to live inside the dialog.
		const copied = await copyText(action.value, dialogRef.current);
		close();
		if (copied) showSnackbar("Email address copied", "success", 2500);
		else showSnackbar(`Could not copy. The address is ${action.value}`, "error", 6000);
	};

	const previewVisible = () => window.matchMedia("(min-width: 768px)").matches;

	const escape = () => {
		if (showKeys) return setShowKeys(false);
		if (focus === "sections") return setFocus("results");
		if (query) {
			setQuery("");
			setScope("all");
			resetFocus();
			return;
		}
		close();
	};

	const onInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
		const mod = e.metaKey || e.ctrlKey;
		if (e.key === "Escape") {
			e.preventDefault();
			escape();
			return;
		}
		if (showKeys) {
			if (e.key === "?") {
				e.preventDefault();
				setShowKeys(false);
			}
			return;
		}
		if (e.key === "?" && !query) {
			e.preventDefault();
			setShowKeys(true);
			return;
		}
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			e.preventDefault();
			const step = e.key === "ArrowDown" ? 1 : -1;
			if (focus === "sections") {
				setSectionIdx((i) => (i + step + sections.length) % sections.length);
			} else if (rows.length > 0) {
				setActive((i) => (i + step + rows.length) % rows.length);
			}
			return;
		}
		if (e.key === "ArrowRight" && focus === "results" && sections.length > 0) {
			const input = e.currentTarget;
			// Only when the caret (or a selection) reaches the end of the text,
			// so the caret still moves while editing mid-query.
			if (input.selectionEnd === input.value.length && previewVisible()) {
				e.preventDefault();
				const start = sections.findIndex((s) => s.index === matchSection);
				setSectionIdx(start >= 0 ? start : 0);
				setFocus("sections");
			}
			return;
		}
		if (e.key === "ArrowLeft" && focus === "sections") {
			e.preventDefault();
			setFocus("results");
			return;
		}
		if (e.key === "Tab" && search.active) {
			e.preventDefault();
			const i = SCOPES.findIndex((s) => s.id === scope);
			const next = SCOPES[(i + (e.shiftKey ? -1 : 1) + SCOPES.length) % SCOPES.length];
			setScope(next.id);
			resetFocus();
			return;
		}
		if (e.key === "Enter" && activeRow) {
			e.preventDefault();
			const anchor = focus === "sections" ? sections[sectionIdx]?.anchor : undefined;
			void run(activeRow, mod, anchor);
		}
	};

	const optionId = (i: number) => `${baseId}-option-${i}`;
	const sectionId = (i: number) => `${baseId}-section-${i}`;
	const listId = `${baseId}-list`;
	const sectionsListId = `${baseId}-sections`;
	const loading = search.active && status === "loading";
	const nothing = search.active && status === "ready" && rows.length === 0 && !relatedPending;

	let lastGroup = "";
	return (
		<>
			<dialog
				ref={dialogRef}
				aria-label="Search the site"
				onCancel={(e) => {
					// Esc with focus outside the input (e.g. after clicking a scope).
					e.preventDefault();
					escape();
				}}
				onClose={() => {
					setShowKeys(false);
					setFocus("results");
				}}
				onClick={(e) => {
					// A click on the backdrop lands on the <dialog> element itself.
					if (e.target === dialogRef.current) close();
				}}
				className="site-search max-w-none w-[calc(100vw-1.5rem)] md:w-[min(56rem,calc(100vw-3rem))] max-h-[calc(100dvh-1.5rem)] md:max-h-[min(40rem,calc(100dvh-8rem))] mt-3 md:mt-[9vh] p-0 overflow-hidden rounded-2xl border border-zinc-700/80 bg-zinc-900/95 text-zinc-100 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] backdrop:bg-black/75 backdrop:backdrop-blur-[3px]"
			>
				<div className="flex flex-col max-h-[inherit]">
					{/* The query, set as a headline. */}
					<div className="px-5 pt-5 pb-3 md:px-7 md:pt-6">
						<div className="flex items-center gap-4">
							<div className="relative flex-1 min-w-0">
								{query ? null : (
									<span
										aria-hidden="true"
										className="absolute inset-y-0 left-0 flex items-baseline gap-3 pointer-events-none whitespace-nowrap"
									>
										<span className="text-[26px] md:text-[32px] leading-[3rem] font-display text-transparent text-edge-outline">
											Search
										</span>
										<span className="hidden text-sm sm:inline text-zinc-500">
											projects, posts, pages and actions
										</span>
									</span>
								)}
								<input
									ref={inputRef}
									role="combobox"
									aria-expanded="true"
									aria-controls={focus === "sections" ? sectionsListId : listId}
									aria-autocomplete="list"
									aria-activedescendant={
										showKeys
											? undefined
											: focus === "sections"
											  ? sectionId(sectionIdx)
											  : activeRow
											    ? optionId(active)
											    : undefined
									}
									aria-label="Search projects, posts, pages and actions"
									value={query}
									maxLength={200}
									autoComplete="off"
									autoCorrect="off"
									spellCheck={false}
									onChange={(e) => {
										setQuery(e.target.value);
										if (!e.target.value.trim()) setScope("all");
										resetFocus();
										setShowKeys(false);
									}}
									onKeyDown={onInputKey}
									className="relative w-full h-12 text-[26px] md:text-[32px] bg-transparent outline-none font-display text-zinc-50 caret-blue-500 placeholder:text-transparent"
								/>
							</div>
							<button
								type="button"
								onClick={close}
								className="shrink-0 rounded-md px-2 py-1 text-sm text-zinc-400 hover:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 md:hidden"
							>
								Close
							</button>
							<span className="hidden md:inline-flex">
								<Keycap>Esc</Keycap>
							</span>
						</div>

						{search.active && !showKeys ? (
							<div className="flex gap-1 mt-3 -mx-1 overflow-x-auto" aria-label="Search scope">
								{SCOPES.map((s) => (
									<button
										key={s.id}
										type="button"
										aria-pressed={scope === s.id}
										onClick={() => {
											setScope(s.id);
											resetFocus();
											inputRef.current?.focus();
										}}
										className={`shrink-0 rounded-full px-3 py-1 text-sm duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
											scope === s.id
												? "bg-zinc-100 text-zinc-900"
												: "text-zinc-400 hover:text-zinc-100"
										}`}
									>
										{s.label}
										<span className={`ml-1.5 tabular-nums ${scope === s.id ? "text-zinc-500" : "text-zinc-600"}`}>
											{counts[s.id]}
										</span>
									</button>
								))}
							</div>
						) : null}
					</div>

					<div className="h-px bg-zinc-800" />

					{showKeys ? (
						<ShortcutSheet />
					) : (
						<div className="flex flex-1 min-h-0">
							{/* Results */}
							<div
								ref={listRef}
								id={listId}
								role="listbox"
								aria-label="Results"
								className="flex-1 min-w-0 px-2 py-2 overflow-y-auto overscroll-contain md:basis-3/5 md:px-3"
							>
								<div ref={listInnerRef} className="relative">
									{spot ? (
										<div
											aria-hidden="true"
											className={`absolute inset-x-0 top-0 rounded-lg transition-[transform,height,opacity] duration-150 ease-out motion-reduce:transition-none ${
												focus === "sections" ? "opacity-50" : "opacity-100"
											}`}
											style={{
												transform: `translateY(${spot.top}px)`,
												height: spot.height,
												background:
													"radial-gradient(180px 90% at 0% 50%, rgba(59,130,246,0.22), transparent 70%), rgba(39,39,42,0.85)",
											}}
										/>
									) : null}
									{rows.map((row, i) => {
										const header = row.group !== lastGroup ? row.group : null;
										lastGroup = row.group;
										return (
											<React.Fragment key={row.key}>
												{header ? (
													<div role="presentation" className="relative px-3 pt-3 pb-1.5 text-xs text-zinc-500">
														{header}
													</div>
												) : null}
												<div
													id={optionId(i)}
													role="option"
													aria-selected={i === active}
													data-index={i}
													onMouseMove={() => i !== active && setActive(i)}
													onClick={(e) => void run(row, e.metaKey || e.ctrlKey)}
													className="relative flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer"
												>
													<RowBody row={row} active={i === active} />
												</div>
											</React.Fragment>
										);
									})}
									{loading ? <Note>Loading the index…</Note> : null}
									{status === "error" ? (
										<Note>Search could not load. Check your connection and try again.</Note>
									) : null}
									{search.active && rows.length === 0 && relatedPending && status === "ready" ? (
										<Note>No exact matches. Looking for related pages…</Note>
									) : null}
									{nothing ? (
										<Note>
											Nothing {scope === "all" ? "on the site" : `in ${SCOPES.find((s) => s.id === scope)?.label.toLowerCase()}`} mentions
											&ldquo;{query.trim()}&rdquo;. Try a shorter or broader word
											{scope === "all" ? "" : ", or press Tab to search the next scope"}.
										</Note>
									) : null}
								</div>
							</div>

							{/* Preview of the active row (desktop). */}
							<aside
								aria-label="Preview"
								className="hidden md:block md:basis-2/5 min-w-0 overflow-y-auto border-l border-zinc-800 px-6 py-5"
							>
								{activeRow ? (
									<Preview
										row={activeRow}
										doc={activeDoc}
										sections={sections}
										matchSection={matchSection}
										focus={focus}
										sectionIdx={sectionIdx}
										sectionId={sectionId}
										sectionsListId={sectionsListId}
										onSection={(anchor, newTab) => void run(activeRow, newTab, anchor)}
										onHoverSection={(i) => {
											setFocus("sections");
											setSectionIdx(i);
										}}
									/>
								) : null}
							</aside>
						</div>
					)}

					{/* Key legend for what the keyboard does right now. */}
					<div className="items-center justify-between hidden gap-4 px-5 py-2.5 text-xs border-t md:flex border-zinc-800 text-zinc-500">
						<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
							{showKeys ? (
								<Legend keys={[<Keycap key="e">Esc</Keycap>]} text="Back to search" />
							) : focus === "sections" ? (
								<>
									<Legend keys={[<Keycap key="u">↑</Keycap>, <Keycap key="d">↓</Keycap>]} text="Move" />
									<Legend keys={[<Keycap key="r">Enter</Keycap>]} text="Jump to section" />
									<Legend keys={[<Keycap key="l">←</Keycap>]} text="Back to results" />
								</>
							) : (
								<>
									<Legend keys={[<Keycap key="u">↑</Keycap>, <Keycap key="d">↓</Keycap>]} text="Move" />
									<Legend keys={[<Keycap key="r">Enter</Keycap>]} text="Open" />
									<Legend keys={[<ModKey key="m" />, <Keycap key="r">Enter</Keycap>]} text="New tab" />
									{sections.length > 0 ? <Legend keys={[<Keycap key="rt">→</Keycap>]} text="Sections" /> : null}
									{search.active ? <Legend keys={[<Keycap key="t">Tab</Keycap>]} text="Scope" /> : null}
								</>
							)}
						</div>
						<button
							type="button"
							onClick={() => {
								setShowKeys((v) => !v);
								inputRef.current?.focus();
							}}
							className="flex items-center gap-1.5 rounded-md px-1 py-0.5 hover:text-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
						>
							<Keycap>?</Keycap>
							{showKeys ? "Hide shortcuts" : "All shortcuts"}
						</button>
					</div>
					<p className="sr-only" aria-live="polite">
						{search.active && status === "ready" ? `${rows.length} results` : ""}
					</p>
				</div>
			</dialog>

			{chordPending ? <ChordHint /> : null}
		</>
	);
}

function RowBody({ row, active }: { row: Row; active: boolean }) {
	if (row.kind === "goto") {
		return (
			<>
				<span className={`flex-1 truncate text-sm ${active ? "text-zinc-50" : "text-zinc-200"}`}>{row.item.label}</span>
				{row.item.chord ? (
					<span className="items-center hidden gap-1 shrink-0 md:flex" aria-label={`Shortcut: G then ${row.item.chord.toUpperCase()}`}>
						<Keycap>G</Keycap>
						<Keycap>{row.item.chord.toUpperCase()}</Keycap>
					</span>
				) : null}
			</>
		);
	}
	if (row.kind === "action") {
		return <span className={`flex-1 truncate text-sm ${active ? "text-zinc-50" : "text-zinc-200"}`}>{row.action.label}</span>;
	}
	const { hit } = row;
	return (
		<div className="flex-1 min-w-0">
			<div className={`truncate text-sm font-medium ${active ? "text-zinc-50" : "text-zinc-200"}`}>
				<Highlight text={hit.doc.title} terms={hit.terms} />
			</div>
			<div className="text-xs truncate text-zinc-500">
				<Highlight text={hit.snippet ?? hit.doc.description} terms={hit.terms} />
			</div>
		</div>
	);
}

function Preview({
	row,
	doc,
	sections,
	matchSection,
	focus,
	sectionIdx,
	sectionId,
	sectionsListId,
	onSection,
	onHoverSection,
}: {
	row: Row;
	doc: ReturnType<ReturnType<typeof useSiteSearch>["getDoc"]>;
	sections: { heading: string; anchor: string; index: number }[];
	matchSection: number | null;
	focus: "results" | "sections";
	sectionIdx: number;
	sectionId: (i: number) => string;
	sectionsListId: string;
	onSection: (anchor: string, newTab: boolean) => void;
	onHoverSection: (i: number) => void;
}) {
	if (row.kind === "action") {
		return (
			<div>
				<p className="text-xs text-zinc-500">Action</p>
				<h3 className="mt-2 text-xl font-display text-zinc-50">{row.action.label}</h3>
				<p className="mt-3 text-sm leading-6 text-zinc-400">{row.action.detail}</p>
			</div>
		);
	}
	if (row.kind === "goto") {
		return (
			<div>
				<p className="text-xs text-zinc-500">Page</p>
				<h3 className="mt-2 text-xl font-display text-zinc-50">{row.item.label}</h3>
				{doc ? <p className="mt-3 text-sm leading-6 text-zinc-400">{doc.description}</p> : null}
				{row.item.chord ? (
					<p className="flex items-center gap-1.5 mt-5 text-xs text-zinc-500">
						From any page, press <Keycap>G</Keycap> then <Keycap>{row.item.chord.toUpperCase()}</Keycap>
					</p>
				) : null}
			</div>
		);
	}
	const { hit } = row;
	return (
		<div>
			<div className="flex items-baseline justify-between gap-3 text-xs text-zinc-500">
				<span>{row.group === "Related by topic" ? "Related by topic" : KIND_LABEL[hit.doc.type]}</span>
				{hit.doc.date ? <time dateTime={hit.doc.date}>{formatDate(hit.doc.date)}</time> : null}
			</div>
			<h3 className="mt-2 text-xl leading-snug font-display text-zinc-50">
				<Highlight text={hit.doc.title} terms={hit.terms} />
			</h3>
			<p className="mt-3 text-sm leading-6 text-zinc-400">
				<Highlight text={hit.doc.description} terms={hit.terms} />
			</p>
			{hit.doc.tags.length > 0 ? (
				<p className="mt-3 text-xs text-zinc-500">{hit.doc.tags.map((t) => `#${t}`).join("  ")}</p>
			) : null}
			{sections.length > 0 ? (
				<div className="mt-6">
					<p className="mb-2 text-xs text-zinc-500">Sections</p>
					<ul id={sectionsListId} role="listbox" aria-label="Sections" className="space-y-0.5">
						{sections.map((s, i) => {
							const selected = focus === "sections" && i === sectionIdx;
							const isMatch = s.index === matchSection;
							return (
								<li
									key={s.anchor}
									id={sectionId(i)}
									role="option"
									aria-selected={selected}
									onMouseMove={() => onHoverSection(i)}
									onClick={(e) => onSection(s.anchor, e.metaKey || e.ctrlKey)}
									className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm cursor-pointer ${
										selected ? "bg-zinc-800 text-zinc-50" : "text-zinc-400 hover:text-zinc-200"
									}`}
								>
									<span
										aria-hidden="true"
										className={`h-1.5 w-1.5 shrink-0 rounded-full ${isMatch ? "bg-blue-500" : "bg-zinc-700"}`}
									/>
									<span className="truncate">{s.heading}</span>
									{isMatch ? <span className="ml-auto text-xs shrink-0 text-blue-400">Match</span> : null}
								</li>
							);
						})}
					</ul>
				</div>
			) : null}
			<p className="flex items-center gap-1.5 mt-6 text-xs text-zinc-500">
				<Keycap>Enter</Keycap> {OPEN_LABEL[hit.doc.type]}
			</p>
		</div>
	);
}

function ShortcutSheet() {
	const anywhere: [React.ReactNode[], string][] = [
		[[<ModKey key="m" />, <Keycap key="k">K</Keycap>], "Open or close search"],
		[[<Keycap key="s">/</Keycap>], "Open search"],
		[[<Keycap key="q">?</Keycap>], "Show these shortcuts"],
		...GO_TO.filter((g) => g.chord).map(
			(g): [React.ReactNode[], string] => [
				[<Keycap key="g">G</Keycap>, <Keycap key="c">{(g.chord as string).toUpperCase()}</Keycap>],
				`Go to ${g.label}`,
			],
		),
	];
	const inSearch: [React.ReactNode[], string][] = [
		[[<Keycap key="u">↑</Keycap>, <Keycap key="d">↓</Keycap>], "Move through results"],
		[[<Keycap key="e">Enter</Keycap>], "Open the result"],
		[[<ModKey key="m" />, <Keycap key="e">Enter</Keycap>], "Open in a new tab"],
		[[<Keycap key="r">→</Keycap>], "Show the result’s sections"],
		[[<Keycap key="l">←</Keycap>], "Back to results"],
		[[<Keycap key="t">Tab</Keycap>], "Next scope: projects, posts, pages"],
		[[<Keycap key="s">Shift</Keycap>, <Keycap key="t">Tab</Keycap>], "Previous scope"],
		[[<Keycap key="x">Esc</Keycap>], "Back, then clear, then close"],
	];
	const Column = ({ title, rows }: { title: string; rows: [React.ReactNode[], string][] }) => (
		<section>
			<h3 className="mb-3 text-sm text-zinc-300">{title}</h3>
			<dl className="space-y-2.5">
				{rows.map(([keys, text]) => (
					<div key={text} className="flex items-center justify-between gap-4 text-sm">
						<dt className="text-zinc-400">{text}</dt>
						<dd className="flex items-center gap-1 shrink-0">{keys}</dd>
					</div>
				))}
			</dl>
		</section>
	);
	return (
		<div className="grid flex-1 min-h-0 gap-8 px-5 py-5 overflow-y-auto md:px-7 md:grid-cols-2">
			<Column title="Anywhere on the site" rows={anywhere} />
			<Column title="In search" rows={inSearch} />
		</div>
	);
}

function Legend({ keys, text }: { keys: React.ReactNode[]; text: string }) {
	return (
		<span className="flex items-center gap-1.5">
			<span className="flex items-center gap-1">{keys}</span>
			{text}
		</span>
	);
}

function Note({ children }: { children: React.ReactNode }) {
	return <p className="px-3 py-6 text-sm text-zinc-400">{children}</p>;
}

/** After G: which letters finish the shortcut. */
function ChordHint() {
	return (
		<div
			role="status"
			className="fixed z-[60] bottom-6 right-6 rounded-xl border border-zinc-700 bg-zinc-900/95 px-4 py-3 text-sm text-zinc-300 shadow-2xl shadow-black/60 backdrop-blur"
		>
			<p className="mb-2 text-xs text-zinc-500">Go to…</p>
			<ul className="grid grid-cols-2 gap-x-5 gap-y-1.5">
				{GO_TO.filter((g) => g.chord).map((g) => (
					<li key={g.url} className="flex items-center gap-2">
						<Keycap>{(g.chord as string).toUpperCase()}</Keycap>
						{g.label}
					</li>
				))}
			</ul>
		</div>
	);
}
