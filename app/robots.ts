import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// Static: built once per deploy from the canonical address, so serving
// robots.txt never depends on a function run. A crawler that cannot fetch
// robots.txt stops crawling the host until it can. Other hosts (*.vercel.app
// aliases, previews) are noindex via next.config.mjs, so they do not need a
// robots.txt of their own.
export default function robots(): MetadataRoute.Robots {
	return {
		// One "*" group only. A crawler obeys only its most specific matching
		// group, so the old per-bot "Allow: /" groups silently re-opened /api/
		// to Googlebot/Bingbot.
		rules: [{ userAgent: "*", allow: "/", disallow: ["/api/"] }],
		sitemap: `${SITE_URL}/sitemap.xml`,
	};
}
