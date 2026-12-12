"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { SeriesPoint } from "@/lib/community/types";
import type { WeekRow } from "./EngagementChart";
import styles from "./community.module.css";

// Holds the chart's space from the first paint (no layout shift) and only
// pulls in recharts once the slot is near the viewport.

const WritingChart = dynamic(() => import("./EngagementChart").then((m) => m.WritingChart), {
	ssr: false,
});
const MessagesChart = dynamic(() => import("./EngagementChart").then((m) => m.MessagesChart), {
	ssr: false,
});
const ServerChart = dynamic(() => import("./EngagementChart").then((m) => m.ServerChart), {
	ssr: false,
});

type View = "writing" | "server" | "messages";
const RANGES = [7, 30, 90] as const;

export function ChartSlot({
	weeks,
	perDay,
}: {
	weeks: WeekRow[];
	perDay: { day: string; messages: number }[];
}) {
	const ref = useRef<HTMLDivElement>(null);
	const [near, setNear] = useState(false);
	const [view, setView] = useState<View>("writing");
	const [days, setDays] = useState<(typeof RANGES)[number]>(30);
	const [points, setPoints] = useState<SeriesPoint[] | null>(null);

	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		const io = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) {
					setNear(true);
					io.disconnect();
				}
			},
			{ rootMargin: "200px" },
		);
		io.observe(el);
		return () => io.disconnect();
	}, []);

	useEffect(() => {
		if (!near || view !== "server") return;
		const ctrl = new AbortController();
		fetch(`/api/community/stats?days=${days}`, { signal: ctrl.signal })
			.then((r) => (r.ok ? r.json() : null))
			.then((b) => setPoints(b?.series ?? []))
			.catch(() => setPoints((p) => p ?? []));
		return () => ctrl.abort();
	}, [near, view, days]);

	return (
		<div className={styles.chartCard}>
			<div className={styles.chartBar}>
				<div className={styles.toggle} role="group" aria-label="Chart">
					<Button
						size="sm"
						variant={view === "writing" ? "default" : "outline"}
						aria-pressed={view === "writing"}
						onClick={() => setView("writing")}
					>
						Write-ups
					</Button>
					<Button
						size="sm"
						variant={view === "server" ? "default" : "outline"}
						aria-pressed={view === "server"}
						onClick={() => setView("server")}
					>
						Members
					</Button>
					{perDay.length ? (
						<Button
							size="sm"
							variant={view === "messages" ? "default" : "outline"}
							aria-pressed={view === "messages"}
							onClick={() => setView("messages")}
						>
							Messages
						</Button>
					) : null}
				</div>
				{view === "server" ? (
					<div className={styles.toggle} role="group" aria-label="Range">
						{RANGES.map((d) => (
							<Button
								key={d}
								size="sm"
								variant={days === d ? "default" : "ghost"}
								aria-pressed={days === d}
								onClick={() => setDays(d)}
							>
								{d}d
							</Button>
						))}
					</div>
				) : null}
			</div>
			<p className={styles.chartNote}>
				{view === "writing"
					? "Reactions and comments on DEV and Hashnode, by the week each write-up went out."
					: view === "messages"
						? "Messages per day across the server's channels."
						: "Discord members and members online, read every hour."}
			</p>
			<div ref={ref} className={styles.chartArea}>
				{!near ? null : view === "writing" ? (
					<WritingChart weeks={weeks} />
				) : view === "messages" ? (
					<MessagesChart perDay={perDay} />
				) : points === null ? null : points.length < 2 ? (
					<p className={styles.chartEmpty}>
						This chart fills in as hourly readings come in. Check back tomorrow.
					</p>
				) : (
					<ServerChart points={points} />
				)}
			</div>
		</div>
	);
}
