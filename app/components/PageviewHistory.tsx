import { unstable_cache } from "next/cache";
import { getHistory, PAGEVIEWS_TAG } from "../lib/pageviews";
import styles from "./Footer.module.css";

// Server component: a quiet sparkline of daily page views and a running total.
// Renders nothing until the cron has stored data, so the footer never shows a
// placeholder or a zero.

const cachedHistory = unstable_cache(getHistory, ["site-pageview-history"], {
	revalidate: 6 * 60 * 60,
	tags: [PAGEVIEWS_TAG],
});

const W = 240;
const H = 28;
const MAX_DAYS = 90;

const dayFmt = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	timeZone: "UTC",
});
const fmt = (iso: string) => dayFmt.format(new Date(`${iso}T00:00:00Z`));

export async function PageviewHistory() {
	const history = await cachedHistory().catch(() => null);
	if (!history) return null;

	const days = history.days.slice(-MAX_DAYS);
	const peak = Math.max(...days.map((d) => d.views), 1);
	const step = days.length > 1 ? W / (days.length - 1) : 0;
	const pts = days.map((d, i) => ({
		x: days.length > 1 ? i * step : W / 2,
		y: H - 2 - (d.views / peak) * (H - 6),
		...d,
	}));
	const line = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
	const area = `${line}L${pts[pts.length - 1].x.toFixed(1)} ${H}L${pts[0].x.toFixed(1)} ${H}Z`;
	const last = pts[pts.length - 1];
	const label = `${history.total.toLocaleString("en-GB")} page views since ${fmt(history.since)}`;

	return (
		<figure className={styles.views}>
			<svg
				className={styles.spark}
				viewBox={`0 0 ${W} ${H}`}
				role="img"
				aria-label={`${label}. Daily views, peak ${peak.toLocaleString("en-GB")}.`}
				preserveAspectRatio="none"
			>
				<path d={area} className={styles.sparkArea} />
				<path d={line} className={styles.sparkLine} vectorEffect="non-scaling-stroke" />
				{pts.map((p) => (
					<rect
						key={p.date}
						x={p.x - Math.max(step, 4) / 2}
						y={0}
						width={Math.max(step, 4)}
						height={H}
						fill="transparent"
					>
						<title>{`${fmt(p.date)}: ${p.views.toLocaleString("en-GB")}`}</title>
					</rect>
				))}
				<circle cx={last.x} cy={last.y} r={1.6} className={styles.sparkDot} />
			</svg>
			<figcaption className={styles.viewsCaption}>{label}</figcaption>
		</figure>
	);
}
