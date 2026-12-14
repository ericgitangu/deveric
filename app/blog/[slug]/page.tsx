import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Mdx } from "@/components/mdx";
import { NOT_FOUND_METADATA, displayTitle, pageMetadata } from "@/lib/seo";
import {
	blogPostingSchema,
	breadcrumbSchema,
	jsonLdScript,
} from "@/lib/structured-data";
import { formatDate, publishedPosts } from "../posts";
import "../../projects/[slug]/mdx.css";
import { PostReactions, PostStats } from "./PostEngagement";

type Params = { slug: string };
// Next 15: params is a Promise in pages, layouts and generateMetadata.
type Props = { params: Promise<Params> };

export function generateStaticParams(): Params[] {
	return publishedPosts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const { slug } = await params;
	const post = publishedPosts.find((p) => p.slug === slug);
	// Unknown slug: the page 404s. Without this the 404 inherited the
	// section layout's title and canonical, and the root's "index, follow"
	// beside Next's own "noindex".
	if (!post) {
		return NOT_FOUND_METADATA;
	}
	const base = pageMetadata({
		title: post.title,
		description: post.description,
		path: `/blog/${post.slug}`,
	});
	// A post with its own share card (frontmatter `image`) uses it for
	// og:image and twitter:image; others keep the site-wide card.
	const image = post.image
		? { url: post.image, width: 1200, height: 630, alt: post.title }
		: undefined;
	return {
		...base,
		keywords: post.tags,
		authors: [{ name: "Eric Gitangu", url: "https://developer.ericgitangu.com" }],
		openGraph: {
			...base.openGraph,
			type: "article",
			publishedTime: post.date,
			authors: ["Eric Gitangu"],
			tags: post.tags,
			...(image ? { images: [image] } : {}),
		},
		...(image
			? { twitter: { ...(base.twitter ?? {}), images: [image.url] } }
			: {}),
	};
}

export default async function BlogPostPage({ params }: Props) {
	const { slug } = await params;
	const post = publishedPosts.find((p) => p.slug === slug);
	if (!post) {
		notFound();
	}

	return (
		<div className="bg-zinc-50 min-h-screen">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{
					__html: jsonLdScript([
						blogPostingSchema({
							slug: post.slug,
							title: displayTitle(post.title),
							description: post.description,
							date: post.date,
							tags: post.tags,
						}),
						breadcrumbSchema([
							{ name: "Home", href: "/" },
							{ name: "Blog", href: "/blog" },
							{ name: displayTitle(post.title), href: `/blog/${post.slug}` },
						]),
					]),
				}}
			/>
			<header className="bg-gradient-to-tl from-black via-zinc-900 to-black px-6 py-24 sm:py-32">
				<div className="mx-auto max-w-2xl text-center">
					<Link
						href="/blog"
						className="text-sm text-zinc-400 hover:text-zinc-100 duration-200"
					>
						&larr; Blog
					</Link>
					<h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl font-display">
						{displayTitle(post.title)}
					</h1>
					<p className="mt-6 text-lg leading-8 text-zinc-300">
						{post.description}
					</p>
					<p className="mt-6 text-sm text-zinc-400">
						By{" "}
						<Link href="/about" className="underline hover:text-zinc-100">
							Eric Gitangu
						</Link>{" "}
						·{" "}
						<time dateTime={new Date(post.date).toISOString()}>
							{formatDate(post.date)}
						</time>
					</p>
					<PostStats slug={post.slug} />
				</div>
			</header>
			<article className="px-4 py-12 mx-auto prose prose-zinc prose-quoteless">
				<Mdx code={post.body.code} />
				<PostReactions slug={post.slug} />
				<aside className="not-prose mt-8 border-t border-zinc-200 pt-6 text-sm text-zinc-600">
					Talk about this post with other engineers in{" "}
					<Link href="/community" className="font-medium text-zinc-900 underline">
						Deveric Engineering on Discord
					</Link>
					.
				</aside>
			</article>
		</div>
	);
}
