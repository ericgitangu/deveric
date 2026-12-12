"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties } from "react";
import { channels } from "../data/channels";
import styles from "./contact.module.css";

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
							rel={
								channel.relMe === false
									? "noopener noreferrer"
									: "me noopener noreferrer"
							}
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
