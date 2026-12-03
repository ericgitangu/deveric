import type { Metadata } from "next";
import { Navigation } from "../components/nav";
import { pageMetadata } from "../lib/seo";
import { ContactChannels } from "./ContactChannels";
import styles from "./contact.module.css";

export const metadata: Metadata = pageMetadata({
	title: "Contact",
	description:
		"Reach Eric Gitangu (Deveric) across every channel — email, GitHub, LinkedIn, X, dev.to, Hashnode, Quora, Reddit and Discord.",
	path: "/contact",
});

export default function ContactPage() {
	return (
		<div className={styles.page}>
			<Navigation />
			<main className={styles.main}>
				<header className={styles.hero}>
					<h1 className={styles.title}>Open a channel.</h1>
					<p className={styles.lede}>
						I'm reachable wherever you already are — code, writing, or a quick
						DM. Pick one.
					</p>
				</header>
				<ContactChannels />
			</main>
		</div>
	);
}
