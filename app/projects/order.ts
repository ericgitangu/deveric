import { allProjects, type Project } from "contentlayer/generated";
import { PROJECTS_PAGE_SIZE, pageCount } from "@/lib/pagination";

/** Published projects: featured first, then newest first. Same order on every page. */
export function projectDisplayOrder(): Project[] {
	const byDate = allProjects
		.filter((p) => p.published)
		.sort((a, b) => {
			const aDate = a.date ? new Date(a.date).getTime() : Number.NaN;
			const bDate = b.date ? new Date(b.date).getTime() : Number.NaN;
			if (!Number.isFinite(aDate)) return Number.isFinite(bDate) ? 1 : 0;
			if (!Number.isFinite(bDate)) return -1;
			return bDate - aDate;
		});
	return [
		...byDate.filter((project) => project.featured),
		...byDate.filter((project) => !project.featured),
	];
}

export function projectPageCount(): number {
	return pageCount(projectDisplayOrder().length, PROJECTS_PAGE_SIZE);
}
