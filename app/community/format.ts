// Small formatters shared by the community page's server and client parts.

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export function fmt(n: number | null | undefined): string {
	return typeof n === "number" ? compact.format(n) : "—";
}

/** "just now", "4 min ago", "3 h ago", "2 days ago". */
export function ago(iso: string | null, now = Date.now()): string {
	if (!iso) return "";
	const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
	if (s < 60) return "just now";
	if (s < 3600) return `${Math.round(s / 60)} min ago`;
	if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
	return `${Math.round(s / 86_400)} days ago`;
}
