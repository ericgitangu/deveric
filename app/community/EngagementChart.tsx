"use client";

import {
	Area,
	Bar,
	CartesianGrid,
	ComposedChart,
	Line,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import type { SeriesPoint } from "@/lib/community/types";
import styles from "./community.module.css";

// Loaded only once the chart scrolls into view (see ChartSlot), so recharts
// never weighs on the first paint. Colors are the board's CSS variables.

export type WeekRow = { label: string; posts: number; engagement: number };

const axis = { stroke: "var(--text-faint)", fontSize: 11, tickLine: false, axisLine: false } as const;

function TipBox({ active, label, payload }: any) {
	if (!active || !payload?.length) return null;
	return (
		<div className={styles.tip}>
			<div className={styles.tipLabel}>{label}</div>
			{payload.map((p: any) => (
				<div key={p.dataKey} className={styles.tipRow}>
					<span className={styles.tipDot} style={{ background: p.color }} />
					{p.name}: <strong>{p.value}</strong>
				</div>
			))}
		</div>
	);
}

export function WritingChart({ weeks }: { weeks: WeekRow[] }) {
	return (
		<ResponsiveContainer width="100%" height="100%">
			<ComposedChart data={weeks} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
				<CartesianGrid stroke="var(--line)" vertical={false} />
				<XAxis dataKey="label" {...axis} minTickGap={24} />
				<YAxis yAxisId="e" {...axis} allowDecimals={false} />
				<YAxis yAxisId="p" orientation="right" hide />
				<Tooltip content={<TipBox />} cursor={{ fill: "var(--surface-hover)" }} />
				<Bar
					yAxisId="e"
					dataKey="engagement"
					name="Reactions and comments"
					fill="var(--accent)"
					radius={[4, 4, 0, 0]}
					maxBarSize={22}
					isAnimationActive={false}
				/>
				<Line
					yAxisId="p"
					dataKey="posts"
					name="Write-ups published"
					stroke="var(--accent-2)"
					strokeWidth={2}
					dot={false}
					type="monotone"
					isAnimationActive={false}
				/>
			</ComposedChart>
		</ResponsiveContainer>
	);
}

const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

export function ServerChart({ points }: { points: SeriesPoint[] }) {
	const data = points.map((p) => ({ ...p, label: day.format(p.t) }));
	return (
		<ResponsiveContainer width="100%" height="100%">
			<ComposedChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
				<defs>
					<linearGradient id="membersFill" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="var(--accent)" stopOpacity={0.35} />
						<stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
					</linearGradient>
				</defs>
				<CartesianGrid stroke="var(--line)" vertical={false} />
				<XAxis dataKey="label" {...axis} minTickGap={32} />
				<YAxis {...axis} allowDecimals={false} />
				<Tooltip content={<TipBox />} />
				<Area
					dataKey="members"
					name="Members"
					stroke="var(--accent)"
					fill="url(#membersFill)"
					strokeWidth={2}
					type="monotone"
					connectNulls
					isAnimationActive={false}
				/>
				<Line
					dataKey="online"
					name="Online"
					stroke="var(--accent-2)"
					strokeWidth={2}
					dot={false}
					type="monotone"
					connectNulls
					isAnimationActive={false}
				/>
			</ComposedChart>
		</ResponsiveContainer>
	);
}

export function MessagesChart({ perDay }: { perDay: { day: string; messages: number }[] }) {
	const data = perDay.map((d) => ({ ...d, label: day.format(new Date(`${d.day}T00:00:00Z`)) }));
	return (
		<ResponsiveContainer width="100%" height="100%">
			<ComposedChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
				<CartesianGrid stroke="var(--line)" vertical={false} />
				<XAxis dataKey="label" {...axis} minTickGap={24} />
				<YAxis {...axis} allowDecimals={false} />
				<Tooltip content={<TipBox />} cursor={{ fill: "var(--surface-hover)" }} />
				<Bar
					dataKey="messages"
					name="Messages"
					fill="var(--accent)"
					radius={[4, 4, 0, 0]}
					maxBarSize={22}
					isAnimationActive={false}
				/>
			</ComposedChart>
		</ResponsiveContainer>
	);
}
