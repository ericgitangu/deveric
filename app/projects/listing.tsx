import Link from "next/link";
import React from "react";
import { allProjects, type Project } from "contentlayer/generated";
import { Navigation } from "../components/nav";
import { Card } from "../components/card";
import { Article } from "./article";
import Particles from "../components/particles";
import { redis, redisConfigured } from "@/lib/redis";
import { Eye } from "lucide-react";
import { jsonLdScript, projectListSchema } from "@/lib/structured-data";
import { Pagination } from "@/components/Pagination";
import { assertKnownTags, projectTagKeys } from "@/lib/projects/taxonomy";
import { PROJECTS_PAGE_SIZE, pageCount, pageSlice } from "@/lib/pagination";
import { projectDisplayOrder } from "./order";
import { ProjectFilters, type FilterProject } from "./filters";
import { TechRow } from "./tech-row";
import { TrackingIn } from "@/components/TrackingIn";

// Page 1 keeps the original layout (featured card, two highlights, then the
// three-column grid); later pages are the grid alone. Both sit inside
// ProjectFilters (which wraps ListSearch), so a query or a tag filter covers
// every project, not just this page.
export async function ProjectsListing({ page }: { page: number }) {
	// No Upstash credentials at all (a local or preview build without the
	// env vars): render zero views instead of failing the build. When Redis
	// IS configured, errors still throw, exactly as before.
	const views = !redisConfigured()
		? ({} as Record<string, number>)
		: (
				await redis.mget<number[]>(
					...allProjects.map((p) => ["pageviews", "projects", p.slug].join(":")),
				)
		  ).reduce((acc, v, i) => {
				acc[allProjects[i].slug] = v ?? 0;
				return acc;
		  }, {} as Record<string, number>);

	assertKnownTags(allProjects);
	const displayOrder = projectDisplayOrder();
	// The compact copy the filters need to draw any project's card.
	const filterable: FilterProject[] = displayOrder.map((p) => ({
		slug: p.slug,
		title: p.title,
		description: p.description,
		date: p.date,
		languages: p.languages,
		frameworks: p.frameworks,
		views: views[p.slug] ?? 0,
		tags: projectTagKeys(p),
	}));
	const count = pageCount(displayOrder.length, PROJECTS_PAGE_SIZE);
	const pageItems = pageSlice(displayOrder, page, PROJECTS_PAGE_SIZE);
	const [featured, top2, top3, ...sorted] = pageItems;
	return (
		<div className="relative min-h-screen pb-16 bg-gradient-to-tl from-black via-zinc-600/20 to-black">
			{page === 1 ? (
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{
						__html: jsonLdScript(
							projectListSchema(
								displayOrder.map((p) => ({
									slug: p.slug,
									title: p.title,
									description: p.description,
								})),
							),
						),
					}}
				/>
			) : null}
			<Navigation />
			<Particles
				className="absolute inset-0 -z-10 animate-fade-in"
				quantity={100}
			/>
			{/* Same hero treatment as About, Journal, Contact and Blog. */}
			<main className="relative z-10 flex flex-col items-center px-4 pt-16 md:pt-24">
				<h1 aria-label="Projects" className="mb-8 text-4xl cursor-default text-edge-outline font-display sm:text-6xl md:text-9xl whitespace-nowrap text-white">
					<TrackingIn text="Projects" />
				</h1>
				<div className="hidden w-screen h-px mb-12 animate-glow md:block animate-fade-right bg-gradient-to-r from-zinc-300/0 via-zinc-300/50 to-zinc-300/0" />
				{page === 1 ? (
					<p className="max-w-2xl mb-10 text-center animate-fade-in text-zinc-400">
						Welcome to my tinkering workspace. Here you will find a collection of
						my hobby projects some inflight. I am always working on something new,
						so check back often.{" "}
						<Link
							href="https://github.com/ericgitangu/"
							className="duration-150 text-zinc-200 hover:text-white"
						>
							View more of my projects <span aria-hidden="true">&rarr;</span>
						</Link>
					</p>
				) : (
					<p className="mb-10 text-center animate-fade-in text-zinc-400">
						Page {page} of {count}
					</p>
				)}
			</main>
			<div className="relative z-10 px-6 mx-auto max-w-7xl lg:px-8 animate-fade-in">
				<ProjectFilters projects={filterable}>
					<div className="space-y-8 md:space-y-16">
						{page === 1 && featured ? (
							<>
								<div className="grid grid-cols-1 gap-8 mx-auto lg:grid-cols-2 ">
									<Card>
										<Link href={`/projects/${featured.slug}`}>
											<article className="relative h-full w-full p-4 md:p-8">
												<div className="flex justify-between gap-2 items-center">
													<div className="text-xs text-zinc-100">
														{featured.date ? (
															<time dateTime={new Date(featured.date).toISOString()}>
																{Intl.DateTimeFormat(undefined, {
																	dateStyle: "medium",
																}).format(new Date(featured.date))}
															</time>
														) : (
															<span>SOON</span>
														)}
													</div>
													<span className="text-slate-400 text-xs  flex items-center gap-1">
														<Eye className="w-4 h-4" />{" "}
														{Intl.NumberFormat("en-US", { notation: "compact" }).format(
															views[featured.slug] ?? 0,
														)}
													</span>
												</div>

												<h2
													id="featured-post"
													className="mt-4 text-3xl font-bold  text-zinc-100 group-hover:text-white sm:text-4xl font-display"
												>
													{featured.title}
												</h2>
												<p className="mt-4 leading-8 duration-150 text-zinc-400 group-hover:text-zinc-300">
													{featured.description}
												</p>
												<TechRow
													languages={featured.languages}
													frameworks={featured.frameworks}
													className="mt-6 lg:mb-10"
												/>
												<div className="absolute bottom-4 md:bottom-8">
													<p className="text-zinc-200 hover:text-zinc-50 hidden lg:block">
														Read more <span aria-hidden="true">&rarr;</span>
													</p>
												</div>
											</article>
										</Link>
									</Card>

									<div className="flex flex-col w-full gap-8  mx-auto border-t border-gray-900/10  lg:mx-0  lg:border-t-0 ">
										{[top2, top3]
											.filter((project): project is Project => Boolean(project))
											.map((project) => (
												<Card key={project.slug}>
													<Article project={project} views={views[project.slug] ?? 0} />
												</Card>
											))}
									</div>
								</div>
								<div className="hidden w-full h-px md:block bg-zinc-800" />
							</>
						) : null}

						<ProjectColumns projects={page === 1 ? sorted : pageItems} views={views} />

						<Pagination
							page={page}
							count={count}
							basePath="/projects"
							prevLabel="Previous"
							nextLabel="Next"
						/>
					</div>
				</ProjectFilters>
			</div>
		</div>
	);
}

function ProjectColumns({
	projects,
	views,
}: {
	projects: Project[];
	views: Record<string, number>;
}) {
	return (
		<div className="grid  grid-cols-1 gap-4 mx-auto lg:mx-0 md:grid-cols-3">
			{[0, 1, 2].map((column) => (
				<div key={column} className="grid grid-cols-1 gap-4">
					{projects
						.filter((_, i) => i % 3 === column)
						.map((project) => (
							<Card key={project.slug}>
								<Article project={project} views={views[project.slug] ?? 0} />
							</Card>
						))}
				</div>
			))}
		</div>
	);
}
