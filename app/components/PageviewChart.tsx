"use client";

import dynamic from "next/dynamic";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { ChartDay } from "./PageviewArea";
import styles from "./Footer.module.css";

// Same approach as the community charts: the box has its final size from the
// first paint (no layout shift), shows the server-drawn sparkline until then,
// and only pulls in recharts once the box is on screen and the browser is idle.

const Area = dynamic(() => import("./PageviewArea").then((m) => m.PageviewArea), {
	ssr: false,
});

export function PageviewChart({
	data,
	fallback,
}: {
	data: ChartDay[];
	fallback: ReactNode;
}) {
	const ref = useRef<HTMLDivElement>(null);
	const [near, setNear] = useState(false);

	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		let idle: number | undefined;
		const io = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) return;
			io.disconnect();
			const show = () => setNear(true);
			idle =
				typeof window.requestIdleCallback === "function"
					? window.requestIdleCallback(show, { timeout: 1500 })
					: window.setTimeout(show, 200);
		});
		io.observe(el);
		return () => {
			io.disconnect();
			if (idle === undefined) return;
			if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
			else window.clearTimeout(idle);
		};
	}, []);

	// aria-hidden: the figure caption is the accessible summary of the numbers.
	return (
		<div ref={ref} className={styles.chart} aria-hidden="true">
			{near ? <Area data={data} /> : fallback}
		</div>
	);
}
