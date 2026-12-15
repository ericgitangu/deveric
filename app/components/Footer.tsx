import Link from "next/link";
import type { CSSProperties } from "react";
import { channels } from "../data/channels";
import styles from "./Footer.module.css";
import { PageviewHistory } from "./PageviewHistory";

// Server component — renders plain crawlable <a>/<Link> markup with no client
// JS. Every page inherits this (mounted in app/layout.tsx), so the full set of
// internal links (incl. the previously-orphaned /about) and rel="me" profile
// links is present in the server HTML for Googlebot on every route.

const internalLinks = [
	{ name: "Home", href: "/" },
	{ name: "About", href: "/about" },
	{ name: "Projects", href: "/projects" },
	{ name: "Blog", href: "/blog" },
	{ name: "Journal", href: "/journal" },
	{ name: "Certifications", href: "/certifications" },
	{ name: "Contact", href: "/contact" },
	{ name: "Community", href: "/community" },
	{ name: "Fun", href: "/fun" },
	{ name: "Privacy", href: "/privacy" },
	{ name: "Terms", href: "/terms" },
];

export function Footer() {
	const socials = channels.filter((c) => c.footer);
	const year = new Date().getFullYear();

	return (
		<footer className={styles.footer}>
			<div className={styles.inner}>
				<nav className={styles.nav} aria-label="Footer">
					{internalLinks.map((item) => (
						<Link key={item.href} href={item.href} className={styles.link}>
							{item.name}
						</Link>
					))}
					<a
						className={styles.link}
						href="https://resume.ericgitangu.com"
						target="_blank"
						rel="me noopener noreferrer"
					>
						Resume
					</a>
					<a className={styles.link} href="https://reflect.ericgitangu.com">
						Reflekt
					</a>
					<a className={styles.link} href="https://agent-plane.ericgitangu.com">
						AgentPlane
					</a>
				</nav>

				<ul className={styles.socials}>
					{socials.map((channel) => (
						<li key={channel.name}>
							<a
								className={styles.social}
								href={channel.href}
								target="_blank"
								rel={
									channel.relMe === false
										? "noopener noreferrer"
										: "me noopener noreferrer"
								}
								title={channel.name}
								style={
									{
										"--brand": channel.brandColor ?? "#a1a1aa",
										"--logo": `url(/logos/brands/${channel.brand}.svg)`,
									} as CSSProperties
								}
							>
								<span className={styles.icon} aria-hidden="true" />
								<span className={styles.srOnly}>{channel.name}</span>
							</a>
						</li>
					))}
				</ul>

				<PageviewHistory />

				<p className={styles.meta}>
					&copy; {year} Eric Gitangu — Senior Software Engineer &amp; Architect.
				</p>
			</div>
		</footer>
	);
}
