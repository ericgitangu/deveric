"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useSwipeable } from "react-swipeable";

interface Tip {
	id: number;
	domain: string;
	tip: string;
}

type LoadState =
	| { status: "loading" }
	| { status: "error" }
	| { status: "ready"; tips: Tip[] };

/** How long a tip stays up while auto-advancing. Must match the progress bar. */
const ADVANCE_MS = 12_000;
/** After a touch on the card, wait this long before auto-advance resumes. */
const TOUCH_RESUME_MS = 8_000;

// Runtime check at the boundary: the JSON from /api/tips is untyped.
function isTip(value: unknown): value is Tip {
	if (typeof value !== "object" || value === null) return false;
	const v = value as Record<string, unknown>;
	return (
		typeof v.id === "number" &&
		typeof v.domain === "string" &&
		typeof v.tip === "string"
	);
}

// Pause on keyboard focus only. A mouse click on a button also focuses it, and
// pausing on that would leave rotation stopped until the user clicks elsewhere.
function isKeyboardFocus(el: Element): boolean {
	try {
		return el.matches(":focus-visible");
	} catch {
		// Browser without :focus-visible: treat all focus as keyboard focus,
		// which errs toward pausing (the accessible default).
		return true;
	}
}

const slideVariants = {
	enter: (dir: 1 | -1) => ({ opacity: 0, x: dir * 24 }),
	center: { opacity: 1, x: 0 },
	exit: (dir: 1 | -1) => ({ opacity: 0, x: dir * -24 }),
};

const iconButton =
	"flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-800/80 text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-40";

const TipFetcher: React.FC = () => {
	const [load, setLoad] = useState<LoadState>({ status: "loading" });
	const [index, setIndex] = useState(0);
	const [direction, setDirection] = useState<1 | -1>(1);
	const [hovered, setHovered] = useState(false);
	const [keyboardFocused, setKeyboardFocused] = useState(false);
	const [touched, setTouched] = useState(false);
	const [userPaused, setUserPaused] = useState(false);
	const touchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const reduceMotion = useReducedMotion() ?? false;
	const headingId = useId();
	const slideId = useId();

	useEffect(() => {
		const controller = new AbortController();
		const fetchTips = async () => {
			try {
				const response = await fetch("/api/tips", {
					signal: controller.signal,
				});
				if (!response.ok) {
					setLoad({ status: "error" });
					return;
				}
				const data: unknown = await response.json();
				const tips = Array.isArray(data) ? data.filter(isTip) : [];
				if (tips.length === 0) {
					setLoad({ status: "error" });
					return;
				}
				// Random start, chosen on the client after fetch, so the server
				// render (loading state) never disagrees with hydration.
				setIndex(Math.floor(Math.random() * tips.length));
				setLoad({ status: "ready", tips });
			} catch {
				// Abort on unmount is expected; anything else shows the error card.
				if (!controller.signal.aborted) setLoad({ status: "error" });
			}
		};
		fetchTips();
		return () => controller.abort();
	}, []);

	useEffect(
		() => () => {
			if (touchTimer.current) clearTimeout(touchTimer.current);
		},
		[],
	);

	const tips = load.status === "ready" ? load.tips : [];
	const count = tips.length;
	const canNavigate = count > 1;
	const autoAdvance = canNavigate && !reduceMotion && !userPaused;
	const rotating = autoAdvance && !hovered && !keyboardFocused && !touched;

	const go = useCallback(
		(step: 1 | -1) => {
			if (count < 2) return;
			setDirection(step);
			setIndex((i) => (i + step + count) % count);
		},
		[count],
	);
	const next = useCallback(() => go(1), [go]);
	const prev = useCallback(() => go(-1), [go]);

	const swipe = useSwipeable({
		onSwipedLeft: next,
		onSwipedRight: prev,
		preventScrollOnSwipe: true,
		trackMouse: false,
		delta: 40,
	});

	const onKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
		if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
		e.preventDefault();
		// The snake game listens for arrow keys on window. Stop the event here so
		// browsing tips does not also steer the snake.
		e.stopPropagation();
		go(e.key === "ArrowRight" ? 1 : -1);
	};

	const onTouchStart = () => {
		if (touchTimer.current) clearTimeout(touchTimer.current);
		setTouched(true);
	};
	const onTouchEnd = () => {
		if (touchTimer.current) clearTimeout(touchTimer.current);
		touchTimer.current = setTimeout(() => setTouched(false), TOUCH_RESUME_MS);
	};

	const current = tips[index];

	return (
		<section
			role="region"
			aria-roledescription="carousel"
			aria-labelledby={headingId}
			tabIndex={0}
			onKeyDown={onKeyDown}
			onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
			onPointerLeave={(e) => e.pointerType === "mouse" && setHovered(false)}
			onFocus={(e) => {
				if (isKeyboardFocus(e.target)) setKeyboardFocused(true);
			}}
			onBlur={(e) => {
				if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
					setKeyboardFocused(false);
				}
			}}
			onTouchStart={onTouchStart}
			onTouchEnd={onTouchEnd}
			onTouchCancel={onTouchEnd}
			className="mt-8 flex w-full max-w-md flex-col rounded-xl border border-zinc-700 bg-zinc-800/80 p-4 text-left text-zinc-100 shadow-lg backdrop-blur-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
		>
			<div className="flex h-7 items-center justify-between">
				<h2 id={headingId} className="text-lg font-semibold">
					Dev Tip <span aria-hidden="true">💡</span>
				</h2>
				{load.status === "ready" && (
					<span
						aria-hidden="true"
						className="rounded-full bg-zinc-900/70 px-2.5 py-0.5 text-xs tabular-nums text-zinc-400"
					>
						{index + 1} / {count}
					</span>
				)}
			</div>

			{/* Fixed-height body: every tip renders in the same box, so the card
			    never grows or shrinks. Overflow scrolls as a fallback only. */}
			<div
				{...swipe}
				id={slideId}
				role="group"
				aria-roledescription="slide"
				aria-label={
					load.status === "ready" ? `${index + 1} of ${count}` : undefined
				}
				aria-live={rotating ? "off" : "polite"}
				aria-atomic="true"
				className="mt-3 flex h-36 touch-pan-y flex-col overflow-y-auto overflow-x-hidden"
			>
				{load.status === "loading" && (
					<div className="my-auto space-y-2">
						<span className="sr-only">Loading tips…</span>
						<div className="h-3 w-1/3 rounded bg-zinc-700 motion-safe:animate-pulse" />
						<div className="h-3 w-full rounded bg-zinc-700 motion-safe:animate-pulse" />
						<div className="h-3 w-5/6 rounded bg-zinc-700 motion-safe:animate-pulse" />
					</div>
				)}
				{load.status === "error" && (
					<p className="my-auto text-sm text-zinc-400">
						Tips are unavailable right now.
					</p>
				)}
				{current && (
					// `custom` on AnimatePresence reaches the exiting tip too, so it
					// leaves in the direction of travel, not the previous one.
					<AnimatePresence initial={false} mode="wait" custom={direction}>
						<motion.p
							key={current.id}
							custom={direction}
							variants={slideVariants}
							initial={reduceMotion ? false : "enter"}
							animate="center"
							exit={reduceMotion ? undefined : "exit"}
							transition={{ duration: 0.2 }}
							className="my-auto text-sm leading-relaxed text-zinc-200"
						>
							<span className="font-semibold text-blue-400">
								{current.domain}:
							</span>{" "}
							{current.tip}
						</motion.p>
					</AnimatePresence>
				)}
			</div>

			<div className="mt-3 flex h-9 items-center gap-3">
				<button
					type="button"
					onClick={prev}
					disabled={!canNavigate}
					aria-controls={slideId}
					aria-label="Previous tip"
					className={iconButton}
				>
					<ChevronLeft className="h-5 w-5" aria-hidden="true" />
				</button>

				{/* Progress bar doubles as the auto-advance timer: when its
				    animation ends, the next tip shows. Pausing pauses the bar, so
				    resuming continues where it stopped. */}
				<div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-700/70">
					{autoAdvance && (
						<div
							key={index}
							onAnimationEnd={(e) => {
								if (e.animationName === "tip-progress") next();
							}}
							className="h-full origin-left animate-tip-progress rounded-full bg-blue-500"
							style={{
								animationDuration: `${ADVANCE_MS}ms`,
								animationPlayState: rotating ? "running" : "paused",
							}}
						/>
					)}
				</div>

				{canNavigate && !reduceMotion && (
					<button
						type="button"
						onClick={() => setUserPaused((p) => !p)}
						aria-label={
							userPaused ? "Resume tip rotation" : "Pause tip rotation"
						}
						aria-pressed={userPaused}
						className={iconButton}
					>
						{userPaused ? (
							<Play className="h-4 w-4" aria-hidden="true" />
						) : (
							<Pause className="h-4 w-4" aria-hidden="true" />
						)}
					</button>
				)}

				<button
					type="button"
					onClick={next}
					disabled={!canNavigate}
					aria-controls={slideId}
					aria-label="Next tip"
					className={iconButton}
				>
					<ChevronRight className="h-5 w-5" aria-hidden="true" />
				</button>
			</div>
		</section>
	);
};

export default TipFetcher;
