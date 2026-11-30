"use client";

import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { FileText, Folder, PenLine, Search } from "lucide-react";
import { useSiteSearch } from "@/hooks/useSiteSearch";
import type { SearchHit } from "@/lib/search/engine";
import type { SearchDocType } from "@/lib/search/types";
import { Highlight } from "./Highlight";
import { OPEN_SITE_SEARCH, type OpenSiteSearchDetail } from "./openSiteSearch";

// Site-wide search: one native <dialog> mounted in the root layout. Opens on
// ⌘K / Ctrl+K, from the nav button, or from a list's empty state. showModal()
// gives the top layer, Escape-to-close and an inert page behind it for free.
// The input is an ARIA combobox; arrow keys move the active option and Enter
// opens it.

const JUMP_TO: { label: string; url: string }[] = [
	{ label: "Home", url: "/" },
	{ label: "About", url: "/about" },
	{ label: "Projects", url: "/projects" },
	{ label: "Blog", url: "/blog" },
	{ label: "Journal", url: "/journal" },
	{ label: "Certifications", url: "/certifications" },
	{ label: "Contact", url: "/contact" },
	{ label: "Fun", url: "/fun" },
];

const GROUPS: { type: SearchDocType; label: string }[] = [
	{ type: "page", label: "Pages" },
	{ type: "project", label: "Projects" },
	{ type: "post", label: "Blog posts" },
];

const ICON: Record<SearchDocType, React.ComponentType<{ className?: string }>> = {
	page: FileText,
	project: Folder,
	post: PenLine,
};

type Option = { key: string; url: string; group: string; hit: SearchHit | null; label: string };

export function CommandPalette() {
	const router = useRouter();
	const dialogRef = useRef<HTMLDialogElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const listRef = useRef<HTMLDivElement>(null);
	const [active, setActive] = useState(0);
	const search = useSiteSearch("all", { limit: 12, relatedLimit: 5 });
	const { query, setQuery, prepare, status, matches, related, relatedPending } = search;
	const baseId = useId();

	const show = useCallback(
		(q?: string) => {
			const dialog = dialogRef.current;
			if (!dialog) return;
			if (typeof q === "string") setQuery(q);
			prepare();
			if (!dialog.open) dialog.showModal();
			setActive(0);
			requestAnimationFrame(() => inputRef.current?.select());
		},
		[prepare, setQuery],
	);

	const close = useCallback(() => {
		dialogRef.current?.close();
	}, []);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
				e.preventDefault();
				if (dialogRef.current?.open) close();
				else show();
			}
		};
		const onOpen = (e: Event) => show((e as CustomEvent<OpenSiteSearchDetail>).detail?.query);
		window.addEventListener("keydown", onKey);
		window.addEventListener(OPEN_SITE_SEARCH, onOpen);
		return () => {
			window.removeEventListener("keydown", onKey);
			window.removeEventListener(OPEN_SITE_SEARCH, onOpen);
		};
	}, [show, close]);

	const options: Option[] = useMemo(() => {
		if (!search.active) {
			return JUMP_TO.map((p) => ({ key: `jump:${p.url}`, url: p.url, group: "Jump to", hit: null, label: p.label }));
		}
		// Groups appear in the order of their best hit, so the most relevant
		// kind of result leads (a query about a post shows posts first).
		const order = [...new Set(matches.map((h) => h.doc.type))];
		const grouped = order.flatMap((type) => {
			const label = GROUPS.find((g) => g.type === type)?.label ?? type;
			return matches
				.filter((h) => h.doc.type === type)
				.map((h) => ({ key: h.doc.id, url: h.doc.url, group: label, hit: h, label: h.doc.title }));
		});
		const rel = related.map((h) => ({
			key: `related:${h.doc.id}`,
			url: h.doc.url,
			group: "Related by topic",
			hit: h,
			label: h.doc.title,
		}));
		return [...grouped, ...rel];
	}, [search.active, matches, related]);

	// Keep the active index valid as results change underneath it.
	useEffect(() => {
		setActive((i) => (options.length === 0 ? 0 : Math.min(i, options.length - 1)));
	}, [options.length]);

	useEffect(() => {
		listRef.current
			?.querySelector<HTMLElement>(`[data-index="${active}"]`)
			?.scrollIntoView({ block: "nearest" });
	}, [active]);

	const go = (url: string) => {
		close();
		router.push(url);
	};

	const onInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "ArrowDown") {
			e.preventDefault();
			setActive((i) => (options.length === 0 ? 0 : (i + 1) % options.length));
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			setActive((i) => (options.length === 0 ? 0 : (i - 1 + options.length) % options.length));
		} else if (e.key === "Enter") {
			const option = options[active];
			if (option) {
				e.preventDefault();
				go(option.url);
			}
		}
	};

	const optionId = (i: number) => `${baseId}-option-${i}`;
	const listId = `${baseId}-list`;
	const loading = search.active && status === "loading";
	const nothing = search.active && status === "ready" && options.length === 0 && !relatedPending;

	let lastGroup = "";
	return (
		<dialog
			ref={dialogRef}
			aria-label="Search the site"
			onClick={(e) => {
				// A click on the backdrop lands on the <dialog> element itself.
				if (e.target === dialogRef.current) close();
			}}
			className="w-[min(40rem,calc(100vw-1.5rem))] max-h-[min(36rem,calc(100dvh-6rem))] mt-[10vh] p-0 overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-950/95 text-zinc-100 shadow-2xl shadow-black/60 backdrop:bg-black/70 backdrop:backdrop-blur-sm"
		>
			<div className="flex flex-col max-h-[inherit]">
					<div className="relative flex items-center border-b border-zinc-800">
						<Search className="absolute w-5 h-5 left-4 text-zinc-500" aria-hidden="true" />
						<input
							ref={inputRef}
							role="combobox"
							aria-expanded="true"
							aria-controls={listId}
							aria-autocomplete="list"
							aria-activedescendant={options[active] ? optionId(active) : undefined}
							aria-label="Search projects, posts and pages"
							placeholder="Search projects, posts and pages"
							value={query}
							maxLength={200}
							autoComplete="off"
							spellCheck={false}
							onChange={(e) => {
								setQuery(e.target.value);
								setActive(0);
							}}
							onKeyDown={onInputKey}
							className="w-full h-14 pl-12 pr-16 text-base bg-transparent outline-none text-zinc-100 placeholder:text-zinc-500"
						/>
						<button
							type="button"
							onClick={close}
							className="absolute px-2 py-1 text-xs border rounded-md right-3 border-zinc-700 text-zinc-400 hover:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
						>
							Esc
						</button>
					</div>

					<div ref={listRef} id={listId} role="listbox" aria-label="Results" className="flex-1 min-h-0 p-2 overflow-y-auto overscroll-contain">
						{options.map((option, i) => {
							const header = option.group !== lastGroup ? option.group : null;
							lastGroup = option.group;
							const Icon = option.hit ? ICON[option.hit.doc.type] : FileText;
							const selected = i === active;
							return (
								<React.Fragment key={option.key}>
									{header ? (
										<div role="presentation" className="px-3 pt-3 pb-1 text-xs font-medium text-zinc-500">
											{header}
										</div>
									) : null}
									<div
										id={optionId(i)}
										role="option"
										aria-selected={selected}
										data-index={i}
										onMouseMove={() => setActive(i)}
										onClick={() => go(option.url)}
										className={`flex items-start gap-3 px-3 py-2.5 rounded-lg cursor-pointer ${
											selected ? "bg-zinc-800/90" : ""
										}`}
									>
										<Icon className={`mt-0.5 h-4 w-4 shrink-0 ${selected ? "text-blue-400" : "text-zinc-500"}`} />
										<div className="min-w-0">
											<div className="truncate text-sm text-zinc-100">
												{option.hit ? <Highlight text={option.label} terms={option.hit.terms} /> : option.label}
											</div>
											{option.hit ? (
												<div className="truncate text-xs text-zinc-500">
													<Highlight text={option.hit.snippet ?? option.hit.doc.description} terms={option.hit.terms} />
												</div>
											) : null}
										</div>
									</div>
								</React.Fragment>
							);
						})}
						{loading ? <p className="px-3 py-6 text-sm text-center text-zinc-500">Loading the index…</p> : null}
						{status === "error" ? (
							<p className="px-3 py-6 text-sm text-center text-zinc-400">
								Search could not load. Check your connection and try again.
							</p>
						) : null}
						{search.active && options.length === 0 && relatedPending && status === "ready" ? (
							<p className="px-3 py-6 text-sm text-center text-zinc-500">No exact matches. Looking for related pages…</p>
						) : null}
						{nothing ? (
							<p className="px-3 py-6 text-sm text-center text-zinc-400">
								Nothing on the site mentions &ldquo;{query.trim()}&rdquo;. Try a shorter or broader word.
							</p>
						) : null}
					</div>

					<div className="items-center hidden gap-4 px-4 py-2.5 text-xs border-t sm:flex border-zinc-800 text-zinc-500">
						<span className="flex items-center gap-1.5">
							<Key>↑</Key>
							<Key>↓</Key>
							move
						</span>
						<span className="flex items-center gap-1.5">
							<Key>Enter</Key>
							open
						</span>
						<span className="flex items-center gap-1.5">
							<Key>Esc</Key>
							close
						</span>
					</div>
					<p className="sr-only" aria-live="polite">
						{search.active && status === "ready" ? `${options.length} results` : ""}
					</p>
			</div>
		</dialog>
	);
}

function Key({ children }: { children: React.ReactNode }) {
	return (
		<kbd className="rounded border border-zinc-700 bg-zinc-800/80 px-1.5 py-0.5 font-sans text-[11px] leading-none text-zinc-400">
			{children}
		</kbd>
	);
}
