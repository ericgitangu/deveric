"use client";
import {
	motion,
	useMotionTemplate,
	useReducedMotion,
	useSpring,
} from "framer-motion";

import { PropsWithChildren, useEffect, useRef, useSyncExternalStore } from "react";

const FINE_POINTER = "(hover: hover) and (pointer: fine)";
const subscribeFinePointer = (onChange: () => void) => {
	const mq = window.matchMedia(FINE_POINTER);
	mq.addEventListener("change", onChange);
	return () => mq.removeEventListener("change", onChange);
};

export const Card: React.FC<PropsWithChildren> = ({ children }) => {
	const prefersReduced = useReducedMotion();
	const finePointer = useSyncExternalStore(
		subscribeFinePointer,
		() => window.matchMedia(FINE_POINTER).matches,
		() => false,
	);

	// The spotlight effect only helps a hover-capable fine pointer (a desktop
	// mouse). Touch devices get nothing from it but still pay the per-move
	// repaint cost of an animated mask-image, so skip it there — and when the
	// visitor asked for reduced motion. This is the main INP win on card-heavy
	// pages (/projects, /blog, /journal) where ~20 cards mount at once.

	const interactive = finePointer && !prefersReduced;

	const mouseX = useSpring(0, { stiffness: 500, damping: 100 });
	const mouseY = useSpring(0, { stiffness: 500, damping: 100 });

	// Coalesce pointer moves to one layout read + spring update per frame
	// instead of one per mousemove event, so dragging the cursor across the
	// grid no longer thrashes layout on every card.
	const frame = useRef(0);
	const pending = useRef<{
		clientX: number;
		clientY: number;
		target: HTMLElement;
	} | null>(null);

	function onMouseMove(e: React.MouseEvent<HTMLDivElement>) {
		pending.current = {
			clientX: e.clientX,
			clientY: e.clientY,
			target: e.currentTarget,
		};
		if (frame.current) return;
		frame.current = requestAnimationFrame(() => {
			frame.current = 0;
			const p = pending.current;
			if (!p) return;
			const { left, top } = p.target.getBoundingClientRect();
			mouseX.set(p.clientX - left);
			mouseY.set(p.clientY - top);
		});
	}

	useEffect(
		() => () => {
			if (frame.current) cancelAnimationFrame(frame.current);
		},
		[],
	);

	const maskImage = useMotionTemplate`radial-gradient(240px at ${mouseX}px ${mouseY}px, white, transparent)`;
	const style = { maskImage, WebkitMaskImage: maskImage };

	return (
		<div
			onMouseMove={interactive ? onMouseMove : undefined}
			className="overflow-hidden relative duration-700 border rounded-xl hover:bg-zinc-800/10 group md:gap-8 hover:border-zinc-400/50 border-zinc-600 "
		>
			{interactive ? (
				<div className="pointer-events-none">
					<div className="absolute inset-0 z-0  transition duration-1000 [mask-image:linear-gradient(black,transparent)]" />
					<motion.div
						className="absolute inset-0 z-10  bg-gradient-to-br opacity-100  via-zinc-100/10  transition duration-1000 group-hover:opacity-50 "
						style={style}
					/>
					<motion.div
						className="absolute inset-0 z-10 opacity-0 mix-blend-overlay transition duration-1000 group-hover:opacity-100"
						style={style}
					/>
				</div>
			) : null}

			{children}
		</div>
	);
};
