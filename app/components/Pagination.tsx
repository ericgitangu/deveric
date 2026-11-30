import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageHref } from "@/lib/pagination";

type Props = {
	page: number;
	count: number;
	basePath: string;
	/** What one step back / forward means here, e.g. "Newer posts". */
	prevLabel: string;
	nextLabel: string;
};

// Plain links, rendered on the server: crawlers follow them and the page
// works before (or without) JavaScript.
export function Pagination({ page, count, basePath, prevLabel, nextLabel }: Props) {
	if (count <= 1) return null;
	const pages = Array.from({ length: count }, (_, i) => i + 1);
	const step =
		"flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-zinc-300 duration-150 hover:text-zinc-50 hover:bg-zinc-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60";
	return (
		<nav
			aria-label="Pagination"
			className="flex flex-wrap items-center justify-between gap-4 pt-8 mt-8 border-t border-zinc-800"
		>
			{page > 1 ? (
				<Link href={pageHref(basePath, page - 1)} rel="prev" className={step}>
					<ChevronLeft className="w-4 h-4" aria-hidden="true" />
					{prevLabel}
				</Link>
			) : (
				<span className="w-24" aria-hidden="true" />
			)}
			<ol className="flex items-center gap-1">
				{pages.map((n) => (
					<li key={n}>
						<Link
							href={pageHref(basePath, n)}
							aria-current={n === page ? "page" : undefined}
							aria-label={`Page ${n} of ${count}`}
							className={`grid place-items-center w-9 h-9 rounded-lg text-sm tabular-nums duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
								n === page
									? "bg-zinc-100 text-zinc-900 font-medium"
									: "text-zinc-400 hover:text-zinc-50 hover:bg-zinc-800/60"
							}`}
						>
							{n}
						</Link>
					</li>
				))}
			</ol>
			{page < count ? (
				<Link href={pageHref(basePath, page + 1)} rel="next" className={step}>
					{nextLabel}
					<ChevronRight className="w-4 h-4" aria-hidden="true" />
				</Link>
			) : (
				<span className="w-24" aria-hidden="true" />
			)}
		</nav>
	);
}
