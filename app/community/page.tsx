import Link from "next/link";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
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
import { RevealItem, RevealList } from "./Reveal";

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

// Contact-board tile variables: the brand color for the signal bar and hover,
// and the mask for the logo. CSS custom properties aren't in CSSProperties.
const discordTile = {
	"--brand": "#5865f2",
	"--logo": "url(/logos/brands/discord.svg)",
} as CSSProperties;

// Post titles carry the site name for search results ("… | Eric Gitangu");
// inside the site that suffix is noise.
function shortTitle(title: string): string {
	return title.replace(/\s*[|·]\s*Eric Gitangu$/, "");
}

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
				</header>

				<RevealList className={contact.grid}>
					<RevealItem className={contact.primary}>
						<a
							className={contact.tile}
							href={DISCORD_INVITE}
							style={discordTile}
							target="_blank"
							rel="noopener noreferrer"
						>
							<span className={contact.logo} aria-hidden="true" />
							<span className={contact.meta}>
								<span className={contact.name}>
									Join {COMMUNITY_NAME} on Discord
								</span>
								<span className={contact.handle}>
									{DISCORD_INVITE.replace("https://", "")}
								</span>
							</span>
						</a>
					</RevealItem>
				</RevealList>

				<section aria-labelledby="rooms" className={styles.section}>
					<h2 id="rooms" className={styles.heading}>
						What's inside
					</h2>
					<RevealList className={contact.grid}>
						{rooms.map((room) => (
							<RevealItem key={room.name}>
								<a
									className={`${contact.tile} ${styles.room}`}
									href={DISCORD_INVITE}
									style={discordTile}
									target="_blank"
									rel="noopener noreferrer"
								>
									<span className={contact.meta}>
										<span className={`${contact.handle} ${styles.roomName}`}>
											{room.name}
										</span>
										<span className={styles.roomText}>{room.text}</span>
									</span>
								</a>
							</RevealItem>
						))}
					</RevealList>
				</section>

				<section aria-labelledby="latest" className={styles.section}>
					<h2 id="latest" className={styles.heading}>
						Latest in #blogs
					</h2>
					<RevealList className={styles.posts}>
						{latest.map((post) => (
							<RevealItem key={post.slug}>
								<Link href={`/blog/${post.slug}`} className={contact.tile}>
									<span className={contact.meta}>
										<span className={contact.name}>{shortTitle(post.title)}</span>
										<time
											className={contact.handle}
											dateTime={new Date(post.date).toISOString()}
										>
											{formatDate(post.date)}
										</time>
									</span>
								</Link>
							</RevealItem>
						))}
					</RevealList>
					<Link href="/blog" className={styles.more}>
						All {publishedPosts.length} write-ups &rarr;
					</Link>
				</section>
			</main>
		</div>
	);
}
