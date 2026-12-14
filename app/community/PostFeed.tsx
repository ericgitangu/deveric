"use client";

import { Brain, ChevronLeft, ChevronRight, Eye, Flame, MessageSquare, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { REACTION_KINDS, type ReactionKind } from "@/lib/community/types";
import contact from "../contact/contact.module.css";
import styles from "./community.module.css";
import { REACTION_LABELS as LABELS, useReactions } from "./useReactions";

// The #blogs feed: every write-up, five to a page. Page one is server-rendered
// so its links are in the HTML; paging happens in the browser. Visitors can
// react to any post (a second tap takes it back); the server keeps one of each
// kind per post per visitor and shows everyone the same totals, plus how many
// people read each post.

export type FeedPost = {
	slug: string;
	title: string;
	date: string;
	dateLabel: string;
	elsewhere: { reactions: number; comments: number; on?: string[] } | null;
};

const PAGE = 5;
const ICONS: Record<ReactionKind, typeof Flame> = { fire: Flame, clap: ThumbsUp, brain: Brain };

export function PostFeed({ posts }: { posts: FeedPost[] }) {
	const pages = Math.max(1, Math.ceil(posts.length / PAGE));
	const [page, setPage] = useState(1);
	const visible = posts.slice((page - 1) * PAGE, page * PAGE);
	const { counts, mine, react: onReact } = useReactions(visible.map((p) => p.slug));
	const [readers, setReaders] = useState<Record<string, number>>({});

	useEffect(() => {
		const ctrl = new AbortController();
		fetch(`/api/community/readers?slugs=${visible.map((p) => p.slug).join(",")}`, { signal: ctrl.signal })
			.then((r) => (r.ok ? r.json() : null))
			.then((b) => b?.readers && setReaders((c) => ({ ...c, ...b.readers })))
			.catch(() => {});
		return () => ctrl.abort();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [page]);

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
								{readers[post.slug] ? (
									<span className={styles.elsewhere}>
										<Eye aria-hidden="true" />
										{readers[post.slug]} {readers[post.slug] === 1 ? "reader" : "readers"}
									</span>
								) : null}
								{post.elsewhere && post.elsewhere.reactions + post.elsewhere.comments > 0 ? (
									<span className={styles.elsewhere}>
										<MessageSquare aria-hidden="true" />
										{post.elsewhere.reactions} reactions, {post.elsewhere.comments} comments on{" "}
										{post.elsewhere.on?.length ? post.elsewhere.on.join(" and ") : "DEV and Hashnode"}
									</span>
								) : null}
							</span>
						</Link>
						<div className={styles.reactions} role="group" aria-label={`React to ${post.title}`}>
							{REACTION_KINDS.map((kind) => {
								const Icon = ICONS[kind];
								const pressed = !!mine[post.slug]?.includes(kind);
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
