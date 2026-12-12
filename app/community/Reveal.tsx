"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

// The Contact board's entrance: tiles rise in with a short stagger, and stand
// still for anyone who prefers reduced motion. Server content passes through
// as children, so the community page stays a server component.
export function RevealList({
	className,
	children,
}: {
	className?: string;
	children: ReactNode;
}) {
	const reduce = useReducedMotion();
	return (
		<motion.ul
			className={className}
			initial="hidden"
			animate="show"
			variants={{
				hidden: {},
				show: { transition: { staggerChildren: reduce ? 0 : 0.045 } },
			}}
		>
			{children}
		</motion.ul>
	);
}

export function RevealItem({
	className,
	children,
}: {
	className?: string;
	children: ReactNode;
}) {
	const reduce = useReducedMotion();
	return (
		<motion.li
			className={className}
			variants={{
				hidden: reduce ? { opacity: 1 } : { opacity: 0, y: 12 },
				show: {
					opacity: 1,
					y: 0,
					transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
				},
			}}
		>
			{children}
		</motion.li>
	);
}
