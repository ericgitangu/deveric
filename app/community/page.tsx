import Link from "next/link";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Navigation } from "../components/nav";
import { displayTitle, pageMetadata } from "../lib/seo";
import {
	breadcrumbSchema,
	communityPageSchema,
	jsonLdScript,
} from "../lib/structured-data";
import { COMMUNITY_NAME, DISCORD_INVITE } from "../data/community";
import { formatDate, publishedPosts } from "../blog/posts";
import contact from "../contact/contact.module.css";
import { unstable_cache } from "next/cache";
import { getSnapshot } from "../lib/community/store";
import type { CommunitySnapshot, ExternalPost } from "../lib/community/types";
import { ChartSlot } from "./ChartSlot";
import styles from "./community.module.css";
import type { WeekRow } from "./EngagementChart";
import { fmt } from "./format";
import { LiveStats } from "./LiveStats";
import { type FeedPost, PostFeed } from "./PostFeed";
import { RevealItem, RevealList } from "./Reveal";

// Static HTML, rebuilt at most every five minutes (ISR). Live numbers then
// refresh in the browser from /api/community/stats.
export const revalidate = 300;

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

const OFFLINE: CommunitySnapshot = {
	discord: { status: "unavailable", readAt: null, data: null },
	activity: { status: "unavailable", readAt: null, data: null },
	devto: { status: "unavailable", readAt: null, data: null },
	hashnode: { status: "unavailable", readAt: null, data: null },
	bySlug: {},
	builtAt: new Date(0).toISOString(),
};

// Cached for the page's ISR window, so reading Redis and the APIs doesn't
// turn the page into a per-request render.
const cachedSnapshot = unstable_cache(getSnapshot, ["community-snapshot"], {
	revalidate: 300,
});

async function loadSnapshot(): Promise<CommunitySnapshot> {
	try {
		return await cachedSnapshot();
	} catch (err) {
		console.error("[community] snapshot:", (err as Error).message);
		return OFFLINE;
	}
}

const WEEK_MS = 7 * 86_400_000;
const weekLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Monday 00:00 UTC of the week holding `t`. */
function weekStart(t: number): number {
	const d = new Date(t);
	const back = (d.getUTCDay() + 6) % 7;
	return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - back);
}

/** The last 16 weeks: write-ups published so far, and the engagement they drew. */
function weeklyRows(bySlug: CommunitySnapshot["bySlug"]): WeekRow[] {
	const now = weekStart(Date.now());
	const first = now - 15 * WEEK_MS;
	const rows = new Map<number, WeekRow>();
	for (let w = first; w <= now; w += WEEK_MS) {
		rows.set(w, { label: weekLabel.format(w), posts: 0, engagement: 0 });
	}
	let before = 0;
	for (const post of publishedPosts) {
		const w = weekStart(new Date(post.date).getTime());
		const row = rows.get(w);
		if (!row) {
			if (w < first) before += 1;
			continue;
		}
		row.posts += 1;
		const e = bySlug[post.slug];
		if (e) row.engagement += e.reactions + e.comments;
	}
	let total = before;
	return [...rows.values()].map((r) => {
		total += r.posts;
		return { ...r, posts: total };
	});
}

function mostDiscussed(s: CommunitySnapshot): (ExternalPost & { site: string })[] {
	const all = [
		...(s.devto.data?.top ?? []).map((p) => ({ ...p, site: "DEV" })),
		...(s.hashnode.data?.top ?? []).map((p) => ({ ...p, site: "Hashnode" })),
	];
	return all
		.filter((p) => p.comments + p.reactions > 0 && p.url.startsWith("https://"))
		.sort((a, b) => b.comments * 2 + b.reactions - (a.comments * 2 + a.reactions))
		.slice(0, 5);
}

export default async function CommunityPage() {
	const snapshot = await loadSnapshot();
	const feed: FeedPost[] = publishedPosts.map((post) => ({
		slug: post.slug,
		title: displayTitle(post.title),
		date: new Date(post.date).toISOString(),
		dateLabel: formatDate(post.date),
		elsewhere: snapshot.bySlug[post.slug] ?? null,
	}));
	const discussed = mostDiscussed(snapshot);
	// The bot replaces the invite if Discord ever drops the permanent one.
	const invite = snapshot.activity.data?.invite ?? DISCORD_INVITE;
	const serverPosts = snapshot.activity.data?.latest ?? [];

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
						every write-up from this blog, and you can ask about any of it. The
						numbers below are live from Discord, DEV and Hashnode.
					</p>
				</header>

				<RevealList className={contact.grid}>
					<RevealItem className={contact.primary}>
						<a
							className={contact.tile}
							href={invite}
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
									{invite.replace("https://", "")}
								</span>
							</span>
						</a>
					</RevealItem>
				</RevealList>

				<section aria-labelledby="live" className={styles.section}>
					<h2 id="live" className={styles.heading}>
						Live
					</h2>
					<LiveStats initial={snapshot} />
				</section>

				<section aria-labelledby="trend" className={styles.section}>
					<h2 id="trend" className={styles.heading}>
						Engagement over time
					</h2>
					<ChartSlot
						weeks={weeklyRows(snapshot.bySlug)}
						perDay={snapshot.activity.data?.perDay ?? []}
					/>
				</section>

				{serverPosts.length ? (
					<section aria-labelledby="server" className={styles.section}>
						<h2 id="server" className={styles.heading}>
							New on the server
						</h2>
						<ul className={styles.posts}>
							{serverPosts.map((post) => (
								<li key={post.url}>
									<a
										href={post.url}
										className={contact.tile}
										style={discordTile}
										target="_blank"
										rel="noopener noreferrer"
									>
										<span className={contact.meta}>
											<span className={contact.name}>{post.text}</span>
											<span className={contact.handle}>
												{post.channel} · {formatDate(post.at)}
											</span>
										</span>
									</a>
								</li>
							))}
						</ul>
					</section>
				) : null}

				<section aria-labelledby="rooms" className={styles.section}>
					<h2 id="rooms" className={styles.heading}>
						What's inside
					</h2>
					<RevealList className={contact.grid}>
						{rooms.map((room) => (
							<RevealItem key={room.name}>
								<a
									className={`${contact.tile} ${styles.room}`}
									href={invite}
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
					<PostFeed posts={feed} />
					<Link href="/blog" className={styles.more}>
						All {publishedPosts.length} write-ups on the blog &rarr;
					</Link>
				</section>

				{discussed.length ? (
					<section aria-labelledby="discussed" className={styles.section}>
						<h2 id="discussed" className={styles.heading}>
							Most discussed on DEV and Hashnode
						</h2>
						<ul className={styles.posts}>
							{discussed.map((post) => (
								<li key={post.url}>
									<a
										href={post.url}
										className={contact.tile}
										target="_blank"
										rel="noopener noreferrer"
									>
										<span className={contact.meta}>
											<span className={contact.name}>{post.title}</span>
											<span className={contact.handle}>
												{post.site} · {fmt(post.comments)} comments · {fmt(post.reactions)} reactions
											</span>
										</span>
									</a>
								</li>
							))}
						</ul>
					</section>
				) : null}
			</main>
		</div>
	);
}
