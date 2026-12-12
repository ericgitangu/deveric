"use client";

import { Heart, MessageSquare, Radio, Users } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import type { CommunitySnapshot, SourceStatus } from "@/lib/community/types";
import { ago, fmt } from "./format";
import styles from "./community.module.css";

// The live strip. The server renders the numbers (so they're in the HTML and
// cost no layout shift); this refreshes them every minute while the tab is
// visible, and stops when it isn't.

const POLL_MS = 60_000;

function StatusBadge({ status, readAt }: { status: SourceStatus; readAt: string | null }) {
	if (status === "live") return <Badge variant="live">live</Badge>;
	if (status === "cached") return (
			<Badge variant="stale" suppressHydrationWarning>
				{ago(readAt)}
			</Badge>
		);
	return <Badge>offline</Badge>;
}

function Stat({
	icon,
	label,
	value,
	detail,
	badge,
	pulse,
}: {
	icon: ReactNode;
	label: string;
	value: string;
	detail?: string;
	badge: ReactNode;
	pulse?: boolean;
}) {
	return (
		<li className={styles.stat}>
			<span className={styles.statTop}>
				<span className={styles.statLabel}>
					{icon}
					{label}
				</span>
				{badge}
			</span>
			<span className={styles.statValue}>
				{pulse ? <span className={styles.pulse} aria-hidden="true" /> : null}
				{value}
			</span>
			{detail ? <span className={styles.statDetail}>{detail}</span> : null}
		</li>
	);
}

export function LiveStats({ initial }: { initial: CommunitySnapshot }) {
	const [snap, setSnap] = useState(initial);

	useEffect(() => {
		let timer: ReturnType<typeof setInterval> | undefined;
		const ctrl = new AbortController();
		const load = async () => {
			try {
				const res = await fetch("/api/community/stats?days=1", { signal: ctrl.signal });
				if (!res.ok) return;
				const body = (await res.json()) as { snapshot?: CommunitySnapshot };
				if (body.snapshot) setSnap(body.snapshot);
			} catch {
				// Keep what's on screen; the next tick tries again.
			}
		};
		const start = () => {
			if (timer || document.visibilityState !== "visible") return;
			timer = setInterval(load, POLL_MS);
		};
		const stop = () => {
			if (timer) clearInterval(timer);
			timer = undefined;
		};
		const onVisibility = () => {
			if (document.visibilityState === "visible") {
				load();
				start();
			} else stop();
		};
		// The server copy may be a few minutes old (ISR), so refresh once
		// after the page settles rather than during hydration.
		const first = setTimeout(load, 1500);
		start();
		document.addEventListener("visibilitychange", onVisibility);
		return () => {
			clearTimeout(first);
			stop();
			ctrl.abort();
			document.removeEventListener("visibilitychange", onVisibility);
		};
	}, []);

	const { discord, devto, hashnode } = snap;
	return (
		<ul className={styles.stats} aria-live="polite">
			<Stat
				icon={<Users aria-hidden="true" />}
				label="Members"
				value={fmt(discord.data?.members)}
				detail="on the Discord server"
				badge={<StatusBadge status={discord.status} readAt={discord.readAt} />}
			/>
			<Stat
				icon={<Radio aria-hidden="true" />}
				label="Online now"
				value={fmt(discord.data?.online)}
				detail="members active on Discord"
				pulse={!!discord.data?.online}
				badge={<StatusBadge status={discord.status} readAt={discord.readAt} />}
			/>
			<Stat
				icon={<Heart aria-hidden="true" />}
				label="DEV"
				value={fmt(devto.data ? devto.data.reactions + devto.data.comments : null)}
				detail={
					devto.data
						? `${fmt(devto.data.reactions)} reactions, ${fmt(devto.data.comments)} comments on ${devto.data.posts} posts`
						: "reactions and comments"
				}
				badge={<StatusBadge status={devto.status} readAt={devto.readAt} />}
			/>
			<Stat
				icon={<MessageSquare aria-hidden="true" />}
				label="Hashnode"
				value={fmt(
					hashnode.data
						? hashnode.data.countsKnown === false
							? hashnode.data.posts
							: hashnode.data.reactions + hashnode.data.comments
						: null,
				)}
				detail={
					hashnode.data
						? hashnode.data.countsKnown === false
							? `${hashnode.data.posts === 1 ? "post" : "posts"} on the Hashnode blog`
							: `${fmt(hashnode.data.reactions)} reactions, ${fmt(hashnode.data.comments)} comments on ${hashnode.data.posts} ${
									hashnode.data.posts === 1 ? "post" : "posts"
								}${hashnode.data.followers ? `, ${fmt(hashnode.data.followers)} followers` : ""}`
						: "posts on the Hashnode blog"
				}
				badge={<StatusBadge status={hashnode.status} readAt={hashnode.readAt} />}
			/>
		</ul>
	);
}
