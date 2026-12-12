"use client";

import { Brain, ChevronLeft, ChevronRight, Flame, MessageSquare, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { REACTION_KINDS, type ReactionCounts, type ReactionKind } from "@/lib/community/types";
import contact from "../contact/contact.module.css";
import styles from "./community.module.css";

// The #blogs feed: every write-up, five to a page. Page one is server-rendered
// so its links are in the HTML; paging happens in the browser. Visitors can
// react to any post; the server limits each visitor to one of each kind per
// post per day.

export type FeedPost = {
	slug: string;
	title: string;
	date: string;
	dateLabel: string;
	elsewhere: { reactions: number; comments: number } | null;
};

const PAGE = 5;
const ICONS: Record<ReactionKind, typeof Flame> = { fire: Flame, clap: ThumbsUp, brain: Brain };
const LABELS: Record<ReactionKind, string> = {
	fire: "Hot fix",
	clap: "Useful",
	brain: "Learned something",
};
const MINE_KEY = "community:reacted";

function loadMine(): Set<string> {
	try {
		const raw = JSON.parse(localStorage.getItem(MINE_KEY) ?? "{}") as Record<string, string>;
		const today = new Date().toISOString().slice(0, 10);
		return new Set(Object.entries(raw).filter(([, d]) => d === today).map(([k]) => k));
	} catch {
		return new Set();
	}
}

function saveMine(mine: Set<string>) {
	try {
		const today = new Date().toISOString().slice(0, 10);
		localStorage.setItem(MINE_KEY, JSON.stringify(Object.fromEntries([...mine].map((k) => [k, today]))));
	} catch {
		// Private mode: the server still enforces the limit.
	}
}

export function PostFeed({ posts }: { posts: FeedPost[] }) {
	const pages = Math.max(1, Math.ceil(posts.length / PAGE));
	const [page, setPage] = useState(1);
	const [counts, setCounts] = useState<Record<string, ReactionCounts>>({});
	const [mine, setMine] = useState<Set<string>>(new Set());
	const visible = posts.slice((page - 1) * PAGE, page * PAGE);

	useEffect(() => setMine(loadMine()), []);

	useEffect(() => {
		const ctrl = new AbortController();
		const slugs = visible.map((p) => p.slug).join(",");
		fetch(`/api/community/react?slugs=${slugs}`, { signal: ctrl.signal })
			.then((r) => (r.ok ? r.json() : null))
			.then((b) => b?.reactions && setCounts((c) => ({ ...c, ...b.reactions })))
			.catch(() => {});
		return () => ctrl.abort();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [page]);

	const onReact = useCallback(
		async (slug: string, kind: ReactionKind) => {
			const key = `${slug}:${kind}`;
			if (mine.has(key)) return;
			const next = new Set(mine).add(key);
			setMine(next);
			saveMine(next);
			setCounts((c) => {
				const row = c[slug] ?? { fire: 0, clap: 0, brain: 0 };
				return { ...c, [slug]: { ...row, [kind]: row[kind] + 1 } };
			});
			try {
				const res = await fetch("/api/community/react", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ slug, kind }),
				});
				const body = await res.json();
				if (res.ok && body.counts) setCounts((c) => ({ ...c, [slug]: body.counts }));
				else throw new Error(String(res.status));
			} catch {
				// Roll the optimistic count back.
				setCounts((c) => {
					const row = c[slug];
					return row ? { ...c, [slug]: { ...row, [kind]: Math.max(0, row[kind] - 1) } } : c;
				});
				const back = new Set(next);
				back.delete(key);
				setMine(back);
				saveMine(back);
			}
		},
		[mine],
	);

	return (
		<>
			<ol className={styles.posts}>
				{visible.map((post) => (
					<li key={post.slug} className={`${contact.tile} ${styles.post}`}>
						<Link href={`/blog/${post.slug}`} className={styles.postLink}>
							<span className={contact.name}>{post.title}</span>
							<span className={styles.postMeta}>
								<time className={contact.handle} dateTime={post.date}>
									{post.dateLabel}
								</time>
								{post.elsewhere && post.elsewhere.reactions + post.elsewhere.comments > 0 ? (
									<span className={styles.elsewhere}>
										<MessageSquare aria-hidden="true" />
										{post.elsewhere.reactions} reactions, {post.elsewhere.comments} comments on DEV and Hashnode
									</span>
								) : null}
							</span>
						</Link>
						<div className={styles.reactions} role="group" aria-label={`React to ${post.title}`}>
							{REACTION_KINDS.map((kind) => {
								const Icon = ICONS[kind];
								const pressed = mine.has(`${post.slug}:${kind}`);
								return (
									<Button
										key={kind}
										size="sm"
										variant={pressed ? "default" : "outline"}
										aria-pressed={pressed}
										aria-label={`${LABELS[kind]}: ${counts[post.slug]?.[kind] ?? 0}`}
										title={LABELS[kind]}
										onClick={() => onReact(post.slug, kind)}
									>
										<Icon aria-hidden="true" />
										<span className={styles.count}>{counts[post.slug]?.[kind] ?? 0}</span>
									</Button>
								);
							})}
						</div>
					</li>
				))}
			</ol>
			<nav className={styles.pager} aria-label="Write-ups pages">
				<Button
					variant="ghost"
					size="sm"
					disabled={page <= 1}
					onClick={() => setPage((p) => p - 1)}
					aria-label="Newer write-ups"
				>
					<ChevronLeft aria-hidden="true" /> Newer
				</Button>
				<span className={styles.pageNum}>
					{page} / {pages}
				</span>
				<Button
					variant="ghost"
					size="sm"
					disabled={page >= pages}
					onClick={() => setPage((p) => p + 1)}
					aria-label="Older write-ups"
				>
					Older <ChevronRight aria-hidden="true" />
				</Button>
			</nav>
		</>
	);
}
