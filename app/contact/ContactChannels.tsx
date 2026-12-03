"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties } from "react";
import styles from "./contact.module.css";

type Channel = {
	brand: string;
	name: string;
	handle: string;
	href: string;
	brandColor?: string;
	primary?: boolean;
};

// Crawlable rel="me" links that double as identity signals for search/SEO.
// Brand mark is self-hosted at /logos/brands/<brand>.svg (CSS-masked).
const channels: Channel[] = [
	{
		brand: "gmail",
		name: "Email",
		handle: "developer.ericgitangu@gmail.com",
		href: "mailto:developer.ericgitangu@gmail.com",
		brandColor: "#ea4335",
		primary: true,
	},
	{
		brand: "github",
		name: "GitHub",
		handle: "ericgitangu",
		href: "https://github.com/ericgitangu",
	},
	{
		brand: "linkedin",
		name: "LinkedIn",
		handle: "in/ericgitangu",
		href: "https://www.linkedin.com/in/ericgitangu",
		brandColor: "#0a66c2",
	},
	{
		brand: "x",
		name: "X",
		handle: "@dev_ericgitangu",
		href: "https://x.com/dev_ericgitangu",
	},
	{
		brand: "devdotto",
		name: "dev.to",
		handle: "ericgitangu",
		href: "https://dev.to/ericgitangu",
	},
	{
		brand: "hashnode",
		name: "Hashnode",
		handle: "@ericgitangu",
		href: "https://hashnode.com/@ericgitangu",
		brandColor: "#2962ff",
	},
	{
		brand: "quora",
		name: "Quora",
		handle: "Eric-Gitangu-3",
		href: "https://www.quora.com/profile/Eric-Gitangu-3",
		brandColor: "#b92b27",
	},
	{
		brand: "reddit",
		name: "Reddit",
		handle: "u/Dev_Eric_Gitangu",
		href: "https://www.reddit.com/user/Dev_Eric_Gitangu",
		brandColor: "#ff4500",
	},
	{
		brand: "discord",
		name: "Discord",
		handle: "dev.eric.gitangu",
		href: "https://discord.com/users/637500198976880670",
		brandColor: "#5865f2",
	},
	{
		brand: "whatsapp",
		name: "WhatsApp",
		handle: "+1 978 710 9475",
		href: "https://wa.me/19787109475",
		brandColor: "#25d366",
	},
];

export function ContactChannels() {
	const reduce = useReducedMotion();

	return (
		<motion.ul
			className={styles.grid}
			initial="hidden"
			animate="show"
			variants={{
				hidden: {},
				show: { transition: { staggerChildren: reduce ? 0 : 0.045 } },
			}}
		>
			{channels.map((channel) => {
				const isMail = channel.href.startsWith("mailto:");
				// CSS custom properties aren't part of the CSSProperties type.
				const style = {
					"--brand": channel.brandColor ?? "var(--accent)",
					"--logo": `url(/logos/brands/${channel.brand}.svg)`,
				} as CSSProperties;

				return (
					<motion.li
						key={channel.name}
						className={channel.primary ? styles.primary : undefined}
						variants={{
							hidden: reduce ? { opacity: 1 } : { opacity: 0, y: 12 },
							show: {
								opacity: 1,
								y: 0,
								transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
							},
						}}
					>
						<a
							className={styles.tile}
							href={channel.href}
							style={style}
							target={isMail ? undefined : "_blank"}
							rel="me noopener noreferrer"
						>
							<span className={styles.logo} aria-hidden="true" />
							<span className={styles.meta}>
								<span className={styles.name}>{channel.name}</span>
								<span className={styles.handle}>{channel.handle}</span>
							</span>
						</a>
					</motion.li>
				);
			})}
		</motion.ul>
	);
}
