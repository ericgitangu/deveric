import Link from "next/link";
import React from "react";
import { Navigation } from "../components/nav";
import { Card } from "../components/card";
import Particles from "../components/particles";
import { Pagination } from "@/components/Pagination";
import { ListSearch } from "@/components/search/ListSearch";
import { POSTS_PAGE_SIZE, pageSlice } from "@/lib/pagination";
import {
	blogListSchema,
	breadcrumbSchema,
	jsonLdScript,
} from "@/lib/structured-data";
import { displayTitle } from "@/lib/seo";
import { BlogReaders, BlogTotals, CardReaders } from "./BlogReaders";
import { formatDate, postPageCount, publishedPosts } from "./posts";
import { TrackingIn } from "@/components/TrackingIn";

// The blog index, one page at a time (newest first). The list sits inside
// ListSearch, so a query searches every post, not just this page.
export function BlogListing({ page }: { page: number }) {
	const count = postPageCount();
	const posts = pageSlice(publishedPosts, page, POSTS_PAGE_SIZE);
	return (
		<div className="relative min-h-screen pb-16 bg-gradient-to-tl from-black via-zinc-600/20 to-black">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{
					__html: jsonLdScript([
						blogListSchema(
							publishedPosts.map((p) => ({
								slug: p.slug,
								title: displayTitle(p.title),
								description: p.description,
							})),
						),
						breadcrumbSchema([
							{ name: "Home", href: "/" },
							{ name: "Blog", href: "/blog" },
						]),
					]),
				}}
			/>
			<Navigation />
			<Particles
				className="absolute inset-0 -z-10 animate-fade-in"
				quantity={100}
			/>
			<main className="relative z-10 flex flex-col items-center px-4 py-16 md:py-24">
				{/* Same hero treatment as About, Journal and Contact. The sr-only
				    prefix keeps the h1 "Engineering blog" for crawlers and screen
				    readers while the visible title stays short enough for the
				    outlined display size. */}
				<h1 aria-label="Engineering Blog" className="mb-8 text-4xl cursor-default text-edge-outline font-display sm:text-6xl md:text-9xl whitespace-nowrap text-white">
					<span className="sr-only">Engineering </span><TrackingIn text="Blog" />
				</h1>
				<div className="hidden w-screen h-px mb-12 animate-glow md:block animate-fade-right bg-gradient-to-r from-zinc-300/0 via-zinc-300/50 to-zinc-300/0" />
				<BlogReaders slugs={posts.map((p) => p.slug)}>
				{page === 1 ? (
					<p className="max-w-2xl mb-6 text-center animate-fade-in text-zinc-400">
						Daily notes by Eric Gitangu: one real problem per post, from
						diagnosis to production. Architecture, payment integrations,
						security and compliance, delivery pipelines.
					</p>
				) : (
					<p className="mb-6 text-center animate-fade-in text-zinc-400">
						Page {page} of {count}
					</p>
				)}
				<BlogTotals />
				{publishedPosts.length === 0 ? (
					<p className="text-zinc-500">First post ships soon.</p>
				) : (
					<div className="w-full max-w-3xl animate-fade-in">
						<ListSearch scope="post" noun="posts" total={publishedPosts.length}>
							<div className="grid w-full grid-cols-1 gap-4">
								{posts.map((post) => (
									<Card key={post.slug}>
										<Link href={`/blog/${post.slug}`}>
											<article className="p-4 md:p-8">
												<time
													dateTime={new Date(post.date).toISOString()}
													className="text-xs text-zinc-400"
												>
													{formatDate(post.date)}
												</time>
												<h2 className="mt-2 text-xl font-medium duration-150 text-zinc-200 group-hover:text-white font-display">
													{displayTitle(post.title)}
												</h2>
												<p className="mt-2 text-sm duration-150 text-zinc-400 group-hover:text-zinc-200">
													{post.description}
												</p>
												{post.tags && post.tags.length > 0 ? (
													<p className="mt-3 text-xs text-zinc-500">
														{post.tags.map((t) => `#${t}`).join(" ")}
													</p>
												) : null}
												<CardReaders slug={post.slug} />
											</article>
										</Link>
									</Card>
								))}
							</div>
							<Pagination
								page={page}
								count={count}
								basePath="/blog"
								prevLabel="Newer posts"
								nextLabel="Older posts"
							/>
						</ListSearch>
					</div>
				)}
				</BlogReaders>
			</main>
		</div>
	);
}
