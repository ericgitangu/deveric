// contentlayer2 is the maintained fork of Contentlayer; next-contentlayer
// 0.3.3 only accepts Next 12 or 13.
import { withContentlayer } from "next-contentlayer2";

/** @type {import('next').NextConfig} */
const nextConfig = {
	pageExtensions: ["js", "jsx", "ts", "tsx", "md", "mdx"],
	experimental: {
		mdxRs: true,
		// Inline the (small) Tailwind stylesheet into the HTML so first paint
		// doesn't wait on a separate render-blocking CSS request.
		inlineCss: true,
	},
	// Site search's self-hosted embedder (app/lib/search/embedder.mjs):
	// load these from node_modules at runtime instead of bundling them.
	// (Next 15 renamed experimental.serverComponentsExternalPackages.)
	serverExternalPackages: ["onnxruntime-web", "@huggingface/tokenizers"],
	// The model and the copied WASM runtime live in .search-model/ (written
	// by scripts/fetch-search-model.mjs). The tracer already follows the
	// embedder's literal path there (observed in `vercel build` output);
	// this include is belt and braces. Globs into node_modules did NOT take
	// effect here (pnpm symlinks), which is why the runtime is copied.
	// (Top-level since Next 15; it was under experimental in 13.)
	outputFileTracingIncludes: {
		"/api/search": ["./.search-model/**/*"],
		"/api/search/route": ["./.search-model/**/*"],
	},
	async redirects() {
		return [
			{
				source: "/projects/vishnu",
				destination: "/projects/medical-ai-assurance",
				permanent: true,
			},
			{
				source: "/projects/pawa-cloud",
				destination: "/projects/multilingual-ai-assistant",
				permanent: true,
			},
			// Page 1 of each listing is the listing itself; keep one URL per page.
			{ source: "/projects/page", destination: "/projects", permanent: true },
			{ source: "/projects/page/1", destination: "/projects", permanent: true },
			{ source: "/blog/page", destination: "/blog", permanent: true },
			{ source: "/blog/page/1", destination: "/blog", permanent: true },
		];
	},
	// *.vercel.app aliases of the production deployment (deveric-io.vercel.app,
	// deveric-vert.vercel.app, previews) serve the full site with 200s. Mark
	// every host except the canonical one noindex so they never compete with
	// developer.ericgitangu.com in search results.
	async headers() {
		return [
			{
				source: "/:path*",
				missing: [{ type: "host", value: "developer.ericgitangu.com" }],
				headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
			},
		];
	},
};

export default withContentlayer(nextConfig);
