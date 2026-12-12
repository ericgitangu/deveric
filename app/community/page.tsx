import Link from "next/link";
import type { Metadata } from "next";
import { Navigation } from "../components/nav";
import { pageMetadata } from "../lib/seo";
import {
	breadcrumbSchema,
	communityPageSchema,
	jsonLdScript,
} from "../lib/structured-data";
import { COMMUNITY_NAME, DISCORD_INVITE } from "../data/community";
import { formatDate, publishedPosts } from "../blog/posts";
import contact from "../contact/contact.module.css";
import styles from "./community.module.css";

const DESCRIPTION =
	"Join Deveric Engineering, Eric Gitangu's Discord server for software engineers: project case studies, every engineering write-up from the blog, and the conversations around them.";

const base = pageMetadata({
	title: `${COMMUNITY_NAME} on Discord`,
	description: DESCRIPTION,
	path: "/community",
});

// Point og:image / twitter:image at this route's own card
// (app/community/opengraph-image.tsx) instead of the site-wide one.
const ogImage = {
	url: "/community/opengraph-image",
	width: 1200,
	height: 630,
	alt: `${COMMUNITY_NAME} — a Discord server for software engineers`,
};

export const metadata: Metadata = {
	...base,
	openGraph: { ...base.openGraph, images: [ogImage] },
	twitter: { ...(base.twitter ?? {}), images: [ogImage.url] },
};

const rooms = [
	{
		name: "#projects",
		text: "Case studies and live demos as they ship, starting with AgentPlane, a multi-agent planner where the AI proposes and you decide.",
	},
	{
		name: "#blogs",
		text: `Every engineering write-up from the blog, ${publishedPosts.length} so far: production fixes in payments, deploys, gates and APIs, written up so you don't hit them twice.`,
	},
	{
		name: "#general",
		text: "Questions, code review asks and the occasional off-by-one joke. Bring your own bugs.",
	},
];

export default function CommunityPage() {
	const latest = publishedPosts.slice(0, 5);

	return (
		<div className={contact.page}>
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{
					__html: jsonLdScript([
						communityPageSchema({ description: DESCRIPTION }),
						breadcrumbSchema([
							{ name: "Home", href: "/" },
							{ name: "Community", href: "/community" },
						]),
					]),
				}}
			/>
			<Navigation />
			<main className={contact.main}>
				<header className={contact.hero}>
					<h1 className={contact.title}>Join the server.</h1>
					<p className={contact.lede}>
						{COMMUNITY_NAME} is my Discord server for engineers who like their
						systems boring in production. I share projects as they ship and
						every write-up from this blog, and you can ask about any of it.
					</p>
					<a
						className={styles.join}
						href={DISCORD_INVITE}
						target="_blank"
						rel="noopener noreferrer"
					>
						<span className={styles.joinLogo} aria-hidden="true" />
						Join {COMMUNITY_NAME} on Discord
					</a>
				</header>

				<section aria-labelledby="rooms" className={styles.section}>
					<h2 id="rooms" className={styles.heading}>
						What's inside
					</h2>
					<ul className={styles.rooms}>
						{rooms.map((room) => (
							<li key={room.name} className={styles.room}>
								<span className={styles.roomName}>{room.name}</span>
								<p className={styles.roomText}>{room.text}</p>
							</li>
						))}
					</ul>
				</section>

				<section aria-labelledby="latest" className={styles.section}>
					<h2 id="latest" className={styles.heading}>
						Latest in #blogs
					</h2>
					<ul className={styles.posts}>
						{latest.map((post) => (
							<li key={post.slug}>
								<Link href={`/blog/${post.slug}`} className={styles.post}>
									<span className={styles.postTitle}>{post.title}</span>
									<time
										className={styles.postDate}
										dateTime={new Date(post.date).toISOString()}
									>
										{formatDate(post.date)}
									</time>
								</Link>
							</li>
						))}
					</ul>
					<Link href="/blog" className={styles.more}>
						All {publishedPosts.length} write-ups &rarr;
					</Link>
				</section>
			</main>
		</div>
	);
}
