"use client";

import {
	type CSSProperties,
	type KeyboardEvent,
	type PointerEvent,
	useRef,
	useState,
} from "react";
import styles from "./Footer.module.css";

// A strip of day-bars with a numeral that doubles as the readout: at rest it
// shows the running total, while scrubbing (pointer, touch or arrow keys) it
// shows the day under the cursor. No tooltip, no chart library; the markup is
// server-rendered, so it is visible before any script runs.

export type StripDay = { date: string; views: number; long: string };

type Props = {
	days: StripDay[];
	total: number;
	since: string; // short date, e.g. "30 Nov"
	until: string;
};

const nf = new Intl.NumberFormat("en-GB");

export function PageviewStrip({ days, total, since, until }: Props) {
	const [active, setActive] = useState<number | null>(null);
	const rail = useRef<HTMLDivElement>(null);
	const peak = Math.max(...days.map((d) => d.views), 1);
	const last = days.length - 1;
	const shown = active === null ? null : days[active];

	const at = (e: PointerEvent<HTMLDivElement>) => {
		const box = rail.current?.getBoundingClientRect();
		if (!box || box.width === 0) return;
		const i = Math.floor(((e.clientX - box.left) / box.width) * days.length);
		setActive(Math.min(last, Math.max(0, i)));
	};

	const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
		const cur = active ?? last;
		const next =
			e.key === "ArrowLeft" ? cur - 1
			: e.key === "ArrowRight" ? cur + 1
			: e.key === "Home" ? 0
			: e.key === "End" ? last
			: null;
		if (next === null) return;
		e.preventDefault();
		setActive(Math.min(last, Math.max(0, next)));
	};

	return (
		<figure className={styles.views}>
			<div className={styles.readout}>
				<span className={styles.numeral}>{nf.format(shown ? shown.views : total)}</span>
				<figcaption className={styles.viewsCaption}>
					{shown ? shown.long : `page views since ${since}`}
				</figcaption>
			</div>
			<div className={styles.plot}>
				<div
					ref={rail}
					className={styles.rail}
					role="slider"
					tabIndex={0}
					aria-label="Daily page views"
					aria-valuemin={0}
					aria-valuemax={last}
					aria-valuenow={active ?? last}
					aria-valuetext={`${(shown ?? days[last]).long}: ${nf.format((shown ?? days[last]).views)} views`}
					data-active={active === null ? undefined : ""}
					onPointerMove={at}
					onPointerDown={at}
					onPointerLeave={() => setActive(null)}
					onPointerCancel={() => setActive(null)}
					onBlur={() => setActive(null)}
					onKeyDown={onKey}
				>
					{days.map((d, i) => (
						<i
							key={d.date}
							className={`${styles.bar} ${i === last ? styles.latest : ""} ${i === active ? styles.on : ""}`}
							style={
								{
									"--h": `${Math.max(4, Math.round((d.views / peak) * 100))}%`,
									"--i": i,
								} as CSSProperties
							}
						/>
					))}
				</div>
				<div className={styles.ends} aria-hidden="true">
					<span>{since}</span>
					<span>{until}</span>
				</div>
			</div>
		</figure>
	);
}
