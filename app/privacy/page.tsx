import { LegalPage } from "../components/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
	title: "Privacy policy",
	description:
		"What developer.ericgitangu.com and the Deveric Engineering Discord bot collect, why, and how long it is kept.",
	path: "/privacy",
});

export default function Privacy() {
	return (
		<LegalPage
			title="Privacy policy"
			updated="December 14, 2026"
			intro="This covers developer.ericgitangu.com and the Deveric Engineering bot on Discord. Both are run by Eric Gitangu in Nairobi, Kenya. The short version: no accounts, no ads, no selling data, and as little stored as the features need."
			sections={[
				{
					heading: "The website",
					body: [
						"Page views and load speed are measured with Vercel Web Analytics and Speed Insights. They use no cookies and report aggregate numbers, not who you are.",
						"When you read a post or react to one, your browser gets a cookie named dv_vid holding a random id. It isn't tied to your name, account or device, and it is used only to count each reader once and to keep one reaction of each kind per post per person. It lasts a year; clearing your cookies removes it.",
						"The site stores a one-way, salted hash of that id next to the reactions you gave, so everyone sees the same totals and your reactions stay pressed when you come back. Tapping a pressed reaction again removes it and the hash beside it. Reader counts are kept as a HyperLogLog, a fixed-size sketch that counts visitors without storing who they are. While a post is open, the page checks in every 30 seconds so it can show how many people are reading now; for that, the hashed id sits in a short list that drops it about a minute after you leave and is deleted entirely five minutes after the last reader goes. Your network address is used only to limit reactions to 30 a minute, through a hash that expires after a minute.",
					],
				},
				{
					heading: "The Discord bot",
					body: [
						"The bot lives only in the Deveric Engineering server. It reads the server's member and online counts, its channel list and recent messages, so the community page can show how active the server is.",
						"From other members' messages it keeps only a count of messages per day. It does not store anyone's name, ID or message text, except the server owner's own posts in #projects and #blogs, which the page shows as a feed.",
						"The bot can create an invite link to the server so the join button keeps working. It sends no messages and takes no moderation actions.",
					],
				},
				{
					heading: "Where data lives and for how long",
					body: [
						"Counts and the latest snapshot are kept in an Upstash Redis database. The snapshot is replaced every few minutes; hourly totals for the engagement chart are kept for up to four months; reaction totals, the hashed ids beside them and reader counts are kept while the post is up.",
						"Public numbers from DEV and Hashnode (reactions and comments on posts) are read from their public APIs and cached the same way.",
					],
				},
				{
					heading: "Your choices",
					body: [
						"Leaving the Discord server removes you from future counts. To ask about or remove anything tied to you, reach out through the contact page at developer.ericgitangu.com/contact.",
					],
				},
			]}
		/>
	);
}
