import { unstable_cache } from "next/cache";
import { getHistory, PAGEVIEWS_TAG } from "../lib/pageviews";
import styles from "./Footer.module.css";
import { PageviewChart } from "./PageviewChart";

// Server component: daily page views as a chart plus a running total. The
// box paints a server-drawn area line first; the interactive recharts chart
// replaces it once the footer is on screen (see PageviewChart). Renders
// nothing until the cron has stored data, so the footer never shows a
// placeholder or a zero.

const cachedHistory = unstable_cache(getHistory, ["site-pageview-history"], {
	revalidate: 6 * 60 * 60,
	tags: [PAGEVIEWS_TAG],
});

const W = 240;
const H = 100;
const MAX_DAYS = 90;
const GRID_ROWS = [25, 50, 75];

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
	const pts = days.map((_, i) => ({
		x: days.length > 1 ? i * step : W / 2,
		y: H - 4 - (days[i].views / peak) * (H - 12),
	}));
	const line = pts
		.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
		.join("");
	const area = `${line}L${pts[pts.length - 1].x.toFixed(1)} ${H}L${pts[0].x.toFixed(1)} ${H}Z`;
	const label = `${history.total.toLocaleString("en-GB")} page views since ${fmt(history.since)}`;

	const fallback = (
		<svg className={styles.sparkFallback} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
			{GRID_ROWS.map((y) => (
				<line key={y} x1={0} x2={W} y1={y} y2={y} className={styles.sparkGrid} />
			))}
			<path d={area} className={styles.sparkArea} />
			<path d={line} className={styles.sparkLine} vectorEffect="non-scaling-stroke" />
		</svg>
	);

	return (
		<figure className={styles.views} aria-label={label}>
			<PageviewChart
				data={days.map((d) => ({ ...d, label: fmt(d.date) }))}
				fallback={fallback}
			/>
			<figcaption className={styles.viewsCaption}>{label}</figcaption>
		</figure>
	);
}
