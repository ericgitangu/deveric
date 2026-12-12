import { pageMetadata } from "@/lib/seo";

// Server layout so this route (a client page) can export its own metadata —
// title, description and, critically, a canonical that overrides the root "/".
export const metadata = pageMetadata({
	title: "Engineering blog",
	description:
		"Daily engineering notes by Eric Gitangu: real problems from diagnosis to production across architecture, payment integrations, security and delivery pipelines.",
	path: "/blog",
});

// The Blog list and its breadcrumb live on the listing (./listing.tsx): in
// this layout they also wrapped every post, so each post page claimed to be
// the blog index with every post in it.
export default function BlogLayout({
	children,
}: { children: React.ReactNode }) {
	return <>{children}</>;
}
