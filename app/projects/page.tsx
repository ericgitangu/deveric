import { ProjectsListing } from "./listing";

// Page 1 of the project listing. Pages 2+ live at /projects/page/[page];
// the listing, ordering and search are shared in ./listing.tsx.
export const revalidate = 600;

// Called, not rendered as <ProjectsListing />: @types/react 18.0 does not
// type async server components as JSX elements.
export default function ProjectsPage() {
	return ProjectsListing({ page: 1 });
}
