"use client";

import {
	Area,
	AreaChart,
	CartesianGrid,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";

// Loaded only once the footer chart is on screen and the browser is idle (see
// PageviewChart), so recharts never weighs on the first paint. Palette matches
// the community charts: accent blue line, soft gradient, faint dashed grid.

export type ChartDay = { date: string; label: string; views: number };

const GRID = "rgba(161, 161, 170, 0.16)";
const AXIS = { fill: "#8b8b94", fontSize: 11 } as const;

type TipProps = {
	active?: boolean;
	label?: string;
	payload?: { value?: number }[];
};

function Tip({ active, label, payload }: TipProps) {
	if (!active || !payload?.length) return null;
	return (
		<div
			style={{
				padding: "6px 10px",
				border: "1px solid rgba(161, 161, 170, 0.3)",
				borderRadius: 8,
				background: "#0b0b0f",
				color: "#d4d4d8",
				fontSize: 12,
				lineHeight: 1.4,
			}}
		>
			<div style={{ color: "#8b8b94" }}>{label}</div>
			<strong style={{ color: "#fafafa" }}>
				{Number(payload[0].value ?? 0).toLocaleString("en-GB")}
			</strong>{" "}
			views
		</div>
	);
}

export function PageviewArea({ data }: { data: ChartDay[] }) {
	return (
		<ResponsiveContainer width="100%" height="100%">
			<AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
				<defs>
					<linearGradient id="pvFill" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="#6b8cff" stopOpacity={0.4} />
						<stop offset="100%" stopColor="#6b8cff" stopOpacity={0} />
					</linearGradient>
				</defs>
				<CartesianGrid stroke={GRID} strokeDasharray="3 4" />
				<XAxis
					dataKey="label"
					tick={AXIS}
					tickLine={false}
					axisLine={{ stroke: GRID }}
					minTickGap={36}
					interval="preserveStartEnd"
				/>
				<YAxis
					tick={AXIS}
					tickLine={false}
					axisLine={false}
					allowDecimals={false}
					tickCount={4}
					width={36}
				/>
				<Tooltip
					content={<Tip />}
					cursor={{ stroke: "#a1a1aa", strokeOpacity: 0.4, strokeDasharray: "3 3" }}
				/>
				<Area
					dataKey="views"
					name="Page views"
					type="monotone"
					stroke="#6b8cff"
					strokeWidth={2}
					fill="url(#pvFill)"
					activeDot={{ r: 3.5, fill: "#fafafa", stroke: "#6b8cff", strokeWidth: 2 }}
					isAnimationActive={false}
				/>
			</AreaChart>
		</ResponsiveContainer>
	);
}
