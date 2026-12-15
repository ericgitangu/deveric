import { unstable_cache } from "next/cache";
import { getHistory, PAGEVIEWS_TAG } from "../lib/pageviews";
import { PageviewStrip } from "./PageviewStrip";

// Server component: reads the stored daily history and hands it to the strip.
// Renders nothing until the cron has stored data, so the footer never shows a
// placeholder or a zero.

const cachedHistory = unstable_cache(getHistory, ["site-pageview-history"], {
	revalidate: 6 * 60 * 60,
	tags: [PAGEVIEWS_TAG],
});

const MAX_DAYS = 90;

const short = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	timeZone: "UTC",
});
const long = new Intl.DateTimeFormat("en-GB", {
	weekday: "short",
	day: "numeric",
	month: "short",
	timeZone: "UTC",
});
const at = (iso: string) => new Date(`${iso}T00:00:00Z`);

export async function PageviewHistory() {
	const history = await cachedHistory().catch(() => null);
	if (!history) return null;

	const days = history.days.slice(-MAX_DAYS);
	return (
		<PageviewStrip
			days={days.map((d) => ({ ...d, long: long.format(at(d.date)) }))}
			total={history.total}
			since={short.format(at(history.since))}
			until={short.format(at(days[days.length - 1].date))}
		/>
	);
}
