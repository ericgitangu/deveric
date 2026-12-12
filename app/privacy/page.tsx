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
			updated="December 12, 2026"
			intro="This covers developer.ericgitangu.com and the Deveric Engineering bot on Discord. Both are run by Eric Gitangu in Nairobi, Kenya. The short version: no accounts, no ads, no selling data, and as little stored as the features need."
			sections={[
				{
					heading: "The website",
					body: [
						"Page views and load speed are measured with Vercel Web Analytics and Speed Insights. They use no cookies and report aggregate numbers, not who you are.",
						"When you react to a post on the community page, the site keeps a count per post and a one-way hash made from your network address and the day. The hash only stops the same visitor reacting twice in a day and expires after 24 hours. Your browser also remembers which posts you reacted to, in local storage on your own device.",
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
						"Counts and the latest snapshot are kept in an Upstash Redis database. The snapshot is replaced every few minutes; hourly totals for the engagement chart are kept for up to four months.",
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
