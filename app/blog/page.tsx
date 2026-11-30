import { BlogListing } from "./listing";

// Page 1 of the blog index. Pages 2+ live at /blog/page/[page]; the list,
// pagination and search are shared in ./listing.tsx.
export default function BlogPage() {
	return <BlogListing page={1} />;
}
