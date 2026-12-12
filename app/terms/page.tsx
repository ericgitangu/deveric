import { LegalPage } from "../components/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
	title: "Terms of service",
	description: "Terms for using developer.ericgitangu.com and the Deveric Engineering Discord bot.",
	path: "/terms",
});

export default function Terms() {
	return (
		<LegalPage
			title="Terms of service"
			updated="December 12, 2026"
			intro="These terms cover developer.ericgitangu.com and the Deveric Engineering bot on Discord. By using either you agree to them."
			sections={[
				{
					heading: "What's offered",
					body: [
						"The site is a personal portfolio and engineering blog. The bot reads activity in the Deveric Engineering Discord server and powers the numbers on the community page. Both are free and provided as is, with no promise that they will always be available or error free.",
					],
				},
				{
					heading: "Using them fairly",
					body: [
						"Don't try to break, overload or scrape the site or its APIs beyond normal reading, and don't game the reaction counts. Taking part in the Discord server also means following Discord's own Terms of Service and Community Guidelines.",
					],
				},
				{
					heading: "Content",
					body: [
						"Posts and code on the site are Eric Gitangu's unless marked otherwise. You're welcome to quote and link to them with credit. What you post on Discord stays yours; the bot does not republish other members' messages.",
					],
				},
				{
					heading: "Liability",
					body: [
						"Articles describe engineering experience and are not professional advice for your system. To the extent the law allows, there is no liability for losses from using the site, the bot or anything published on them.",
					],
				},
				{
					heading: "Changes and contact",
					body: [
						"These terms may change; the date above shows the latest version. Questions go through developer.ericgitangu.com/contact. How data is handled is covered in the privacy policy at developer.ericgitangu.com/privacy.",
					],
				},
			]}
		/>
	);
}
