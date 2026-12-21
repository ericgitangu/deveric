import { ProjectsListing } from "./listing";

// Page 1 of the project listing. Pages 2+ live at /projects/page/[page];
// the listing, ordering and search are shared in ./listing.tsx.
// force-static for the same reason as /projects/[slug]: the Redis view-count
// read is a no-store fetch, which otherwise turns this route into a
// per-request render and makes `revalidate` a no-op (x-vercel-cache MISS,
// Cache-Control: private, no-store on every visit).
export const dynamic = "force-static";
export const revalidate = 600;

// Called, not rendered as <ProjectsListing />: @types/react 18.0 does not
// type async server components as JSX elements.
export default function ProjectsPage() {
	return ProjectsListing({ page: 1 });
}
