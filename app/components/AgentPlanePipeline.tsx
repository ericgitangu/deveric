"use client";

/**
 * AgentPlane pipeline walk-through, mounted from content/projects/agent-plane.mdx.
 *
 * A replayable, staged view of one run: an epic goes through the Decomposer,
 * the Estimator and the Assigner, and comes out as `proposed` sub-issues that a
 * person has to accept. Everything here is illustrative sample data. No model
 * is called and nothing is fetched.
 *
 * The behaviours it shows are the real ones (apps/agents/src/workers/*):
 *   - forced tool-use, so the reply must fit a schema;
 *   - story points snapped onto {1,2,3,5,8} (a returned 4 becomes 3: the worker
 *     takes min() over the set by distance, and 3 wins the tie with 5);
 *   - an assignee id that is not on the roster is dropped to unassigned and
 *     logged as `assigner_invalid_member_id`;
 *   - stages stream in one after another over SSE;
 *   - proposals only become work when a human accepts them.
 *
 * Timeline is one integer, `frame`, advanced by a timeout chain. Every visible
 * value is derived from it, so there is no second source of truth to drift.
 */
import { RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const FIBONACCI = [1, 2, 3, 5, 8] as const;

/** Nearest Fibonacci value; ties go to the lower one, as in the worker. */
function snapToFibonacci(n: number): number {
	return FIBONACCI.reduce((best, f) =>
		Math.abs(f - n) < Math.abs(best - n) ? f : best,
	);
}

type Member = { id: string; name: string; skill: string };

const ROSTER: readonly Member[] = [
	{ id: "m_amara", name: "Amara", skill: "data engineering" },
	{ id: "m_kofi", name: "Kofi", skill: "backend" },
	{ id: "m_wanjiru", name: "Wanjiru", skill: "frontend" },
	{ id: "m_tendai", name: "Tendai", skill: "technical writing" },
];

type SubIssue = {
	id: string;
	title: string;
	/** What the model returned, before the clamp. */
	modelPoints: number;
	/** What the Assigner returned, before roster validation. */
	recommendedId: string;
};

const EPIC = {
	title: "Stand up a data intake portal",
	body: "Partners need to submit datasets for review. Build the intake, the checks and the review queue, and leave a runbook behind.",
};

const SUB_ISSUES: readonly SubIssue[] = [
	{
		id: "t1",
		title: "Map data sources and owners",
		modelPoints: 3,
		recommendedId: "m_amara",
	},
	{
		id: "t2",
		title: "Define the ingestion contract",
		modelPoints: 5,
		recommendedId: "m_kofi",
	},
	{
		id: "t3",
		title: "Validate and scan uploads",
		modelPoints: 4,
		recommendedId: "m_kofi",
	},
	{
		id: "t4",
		title: "Build the review dashboard",
		modelPoints: 8,
		recommendedId: "m_wanjiru",
	},
	{
		id: "t5",
		title: "Write the runbook",
		modelPoints: 2,
		// Not on the roster: this is the guard case.
		recommendedId: "m_nia",
	},
];

const COUNT = SUB_ISSUES.length;

/* Frame map. 0 idle, 1 Decomposer starts, then one frame per row per stage. */
const TITLE_AT = 2; // row i appears at TITLE_AT + i
const DECOMPOSER_DONE = TITLE_AT + COUNT; // 7
const POINTS_AT = DECOMPOSER_DONE + 1; // 8
const ESTIMATOR_DONE = POINTS_AT + COUNT; // 13
const ASSIGNEE_AT = ESTIMATOR_DONE + 1; // 14
const END = ASSIGNEE_AT + COUNT; // 19
const FRAME_MS = 430;
const START_DELAY_MS = 250;

type StageState = "waiting" | "running" | "done";

function stageState(frame: number, from: number, to: number): StageState {
	if (frame < from) return "waiting";
	return frame < to ? "running" : "done";
}

type StageDef = {
	name: string;
	job: string;
	guard: string;
	from: number;
	to: number;
	summary: (rows: readonly Resolved[]) => string;
};

type Resolved = {
	issue: SubIssue;
	points: number;
	clamped: boolean;
	assignee: Member | null;
};

const RESOLVED: readonly Resolved[] = SUB_ISSUES.map((issue) => {
	const points = snapToFibonacci(issue.modelPoints);
	return {
		issue,
		points,
		clamped: points !== issue.modelPoints,
		assignee: ROSTER.find((m) => m.id === issue.recommendedId) ?? null,
	};
});

const TOTAL_POINTS = RESOLVED.reduce((sum, r) => sum + r.points, 0);
const UNASSIGNED = RESOLVED.filter((r) => r.assignee === null).length;

const STAGES: readonly StageDef[] = [
	{
		name: "Decomposer",
		job: "Splits the epic into 3 to 7 sub-issues.",
		guard: "Forced tool-use. The reply must fit the schema.",
		from: 1,
		to: DECOMPOSER_DONE,
		summary: (rows) => `${rows.length} sub-issues`,
	},
	{
		name: "Estimator",
		job: "Gives each one Fibonacci story points.",
		guard: "Any other value snaps to the nearest of 1, 2, 3, 5, 8.",
		from: DECOMPOSER_DONE,
		to: ESTIMATOR_DONE,
		summary: () => `${TOTAL_POINTS} points`,
	},
	{
		name: "Assigner",
		job: "Recommends an owner from the roster.",
		guard: "An id that is not on the roster becomes unassigned.",
		from: ESTIMATOR_DONE,
		to: END,
		summary: (rows) =>
			`${rows.length - UNASSIGNED} assigned, ${UNASSIGNED} unassigned`,
	},
];

type Note = { frame: number; who: string; text: string; warn?: boolean };

const CLAMPED = RESOLVED.find((r) => r.clamped);
const DROPPED = RESOLVED.find((r) => r.assignee === null);

const NOTES: readonly Note[] = [
	{
		frame: DECOMPOSER_DONE,
		who: "decomposer",
		text: `${COUNT} proposals, schema-valid`,
	},
	...(CLAMPED
		? [
				{
					frame: POINTS_AT + SUB_ISSUES.indexOf(CLAMPED.issue),
					who: "estimator",
					text: `${CLAMPED.issue.id}: model returned ${CLAMPED.issue.modelPoints}, stored ${CLAMPED.points}`,
				},
		  ]
		: []),
	{
		frame: ESTIMATOR_DONE,
		who: "estimator",
		text: `${COUNT} estimates, ${TOTAL_POINTS} points`,
	},
	...(DROPPED
		? [
				{
					frame: ASSIGNEE_AT + SUB_ISSUES.indexOf(DROPPED.issue),
					who: "assigner",
					text: `assigner_invalid_member_id ${DROPPED.issue.id} returned_id=${DROPPED.issue.recommendedId}, set to unassigned`,
					warn: true,
				},
		  ]
		: []),
	{
		frame: END,
		who: "run",
		text: `${COUNT} proposals saved as proposed, waiting for a person`,
	},
];

function clampCount(frame: number, offset: number): number {
	return Math.min(COUNT, Math.max(0, frame - offset));
}

function announce(frame: number): string {
	if (frame <= 0) return "Sample run not started.";
	if (frame >= END)
		return `Run complete. ${COUNT} proposals are waiting for a person to accept them.`;
	const running = STAGES.find(
		(s) => stageState(frame, s.from, s.to) === "running",
	);
	return running ? `${running.name} running.` : "";
}

const labelClass =
	"text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-zinc-500";

export function AgentPlanePipeline() {
	const [frame, setFrame] = useState(0);
	const [started, setStarted] = useState(false);
	const [accepted, setAccepted] = useState<ReadonlySet<string>>(new Set());
	const figureRef = useRef<HTMLElement>(null);
	const timer = useRef<number | undefined>(undefined);
	const autoplayed = useRef(false);

	const stop = useCallback(() => {
		if (timer.current !== undefined) {
			window.clearTimeout(timer.current);
			timer.current = undefined;
		}
	}, []);

	const play = useCallback(() => {
		stop();
		autoplayed.current = true;
		setStarted(true);
		setAccepted(new Set());
		setFrame(0);
		let f = 0;
		const step = () => {
			f += 1;
			setFrame(f);
			if (f < END) timer.current = window.setTimeout(step, FRAME_MS);
		};
		timer.current = window.setTimeout(step, START_DELAY_MS);
	}, [stop]);

	// Play once when the figure scrolls into view. Under reduced motion, or
	// without IntersectionObserver, show the finished run instead: a person can
	// still press Replay to step through it.
	useEffect(() => {
		const node = figureRef.current;
		if (!node) return;
		const reduce = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;
		if (reduce || typeof IntersectionObserver === "undefined") {
			autoplayed.current = true;
			setStarted(true);
			setFrame(END);
			return;
		}
		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting && !autoplayed.current) {
					observer.disconnect();
					play();
				}
			},
			{ threshold: 0.3 },
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, [play]);

	useEffect(() => stop, [stop]);

	const titles = clampCount(frame, TITLE_AT - 1);
	const points = clampCount(frame, POINTS_AT - 1);
	const assignees = clampCount(frame, ASSIGNEE_AT - 1);
	const finished = frame >= END;
	const visibleNotes = NOTES.filter((n) => frame >= n.frame);

	const accept = (id: string) => setAccepted((prev) => new Set(prev).add(id));

	return (
		<figure
			ref={figureRef}
			aria-labelledby="ap-pipeline-caption"
			className="not-prose my-10 border-y border-zinc-300 py-6 text-zinc-900"
		>
			<div className="flex items-start justify-between gap-4">
				<figcaption id="ap-pipeline-caption">
					<p className={labelClass}>Sample run</p>
					<p className="mt-1 text-sm text-zinc-600">
						Illustrative data. No model is called.
					</p>
				</figcaption>
				<button
					type="button"
					onClick={play}
					className="inline-flex shrink-0 items-center gap-2 border border-zinc-900 px-3 py-1.5 text-sm font-medium text-zinc-900 motion-safe:transition-colors hover:bg-zinc-900 hover:text-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
				>
					<RotateCcw aria-hidden className="h-3.5 w-3.5" />
					{started ? "Replay" : "Run sample"}
				</button>
			</div>

			<p role="status" className="sr-only">
				{announce(frame)}
			</p>

			<div className="mt-7">
				<p className={labelClass}>Epic</p>
				<p className="mt-1 font-display text-2xl leading-tight tracking-tight">
					{EPIC.title}
				</p>
				<p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-zinc-600">
					{EPIC.body}
				</p>
			</div>

			<ol className="mt-8 grid border-t border-zinc-300 sm:grid-cols-3">
				{STAGES.map((stage, i) => {
					const state = stageState(frame, stage.from, stage.to);
					return (
						<li
							key={stage.name}
							className="relative py-4 sm:pr-5"
							aria-current={state === "running" ? "step" : undefined}
						>
							<span
								aria-hidden
								className={`absolute -top-px left-0 h-0.5 w-full origin-left motion-safe:transition-[transform,background-color] motion-safe:duration-500 ${
									state === "waiting"
										? "scale-x-0 bg-zinc-900"
										: state === "running"
										? "scale-x-100 bg-orange-600"
										: "scale-x-100 bg-zinc-900"
								}`}
							/>
							<p className="flex items-baseline gap-2">
								<span className="text-xs tabular-nums text-zinc-500">
									{String(i + 1).padStart(2, "0")}
								</span>
								<span className="font-display text-lg leading-none">
									{stage.name}
								</span>
							</p>
							<p className="mt-2 text-sm text-zinc-700">{stage.job}</p>
							<p className="mt-1 text-xs leading-relaxed text-zinc-500">
								{stage.guard}
							</p>
							<p
								className={`mt-3 text-xs tabular-nums ${
									state === "running" ? "text-orange-700" : "text-zinc-500"
								}`}
							>
								{state === "waiting" && "Waiting"}
								{state === "running" && "Running"}
								{state === "done" && `Done: ${stage.summary(RESOLVED)}`}
							</p>
						</li>
					);
				})}
			</ol>

			<div className="mt-4 overflow-x-auto">
				<table className="w-full min-w-[34rem] border-collapse text-left text-sm">
					<thead>
						<tr className="border-y border-zinc-300">
							<th scope="col" className={`${labelClass} py-2 pr-3 font-medium`}>
								Sub-issue
							</th>
							<th
								scope="col"
								className={`${labelClass} w-20 py-2 pr-3 text-right font-medium`}
							>
								Points
							</th>
							<th scope="col" className={`${labelClass} py-2 pr-3 font-medium`}>
								Assignee
							</th>
							<th scope="col" className={`${labelClass} w-28 py-2 font-medium`}>
								Status
							</th>
						</tr>
					</thead>
					<tbody>
						{RESOLVED.map((row, i) => {
							const hasTitle = i < titles;
							const hasPoints = i < points;
							const hasAssignee = i < assignees;
							const isAccepted = accepted.has(row.issue.id);
							return (
								<tr
									key={row.issue.id}
									className="border-b border-zinc-200 align-top"
								>
									<td
										className={`py-2.5 pr-3 motion-safe:transition-opacity motion-safe:duration-300 ${
											hasTitle ? "opacity-100" : "text-zinc-300"
										}`}
									>
										{hasTitle ? (
											<>
												<span className="mr-2 text-xs tabular-nums text-zinc-500">
													{row.issue.id}
												</span>
												{row.issue.title}
											</>
										) : (
											<span aria-hidden>&mdash;</span>
										)}
									</td>
									<td className="py-2.5 pr-3 text-right tabular-nums">
										{hasPoints ? (
											row.clamped ? (
												<span>
													<s className="mr-1.5 text-zinc-400">
														{row.issue.modelPoints}
													</s>
													<span className="font-medium text-orange-700">
														{row.points}
													</span>
													<span className="sr-only">
														, the model returned {row.issue.modelPoints},
														snapped to {row.points}
													</span>
												</span>
											) : (
												<span className="font-medium">{row.points}</span>
											)
										) : (
											<span aria-hidden className="text-zinc-300">
												&mdash;
											</span>
										)}
									</td>
									<td className="py-2.5 pr-3">
										{hasAssignee ? (
											row.assignee ? (
												<>
													{row.assignee.name}
													<span className="ml-2 text-xs text-zinc-500">
														{row.assignee.skill}
													</span>
												</>
											) : (
												<>
													<span className="font-medium text-orange-700">
														unassigned
													</span>
													<span className="ml-2 text-xs text-zinc-500">
														<s>{row.issue.recommendedId}</s> not on roster
													</span>
												</>
											)
										) : (
											<span aria-hidden className="text-zinc-300">
												&mdash;
											</span>
										)}
									</td>
									<td className="py-2.5 text-xs">
										{finished ? (
											isAccepted ? (
												<span className="font-medium text-zinc-900">
													Accepted
												</span>
											) : (
												<span className="flex flex-wrap items-baseline gap-x-2">
													<span className="text-zinc-500">proposed</span>
													<button
														type="button"
														onClick={() => accept(row.issue.id)}
														aria-label={`Accept: ${row.issue.title}`}
														className="font-medium text-zinc-900 underline decoration-zinc-400 underline-offset-4 hover:decoration-orange-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
													>
														Accept
													</button>
												</span>
											)
										) : (
											<span aria-hidden className="text-zinc-300">
												&mdash;
											</span>
										)}
									</td>
								</tr>
							);
						})}
					</tbody>
					<tfoot>
						<tr>
							<th scope="row" className={`${labelClass} py-2 pr-3 font-medium`}>
								Total
							</th>
							<td className="py-2 pr-3 text-right tabular-nums text-zinc-700">
								{frame >= ESTIMATOR_DONE ? TOTAL_POINTS : ""}
							</td>
							<td />
							<td className="py-2 text-xs tabular-nums text-zinc-500">
								{finished ? `${accepted.size} of ${COUNT} accepted` : ""}
							</td>
						</tr>
					</tfoot>
				</table>
			</div>

			<div className="mt-6 grid gap-6 sm:grid-cols-[1fr_auto]">
				<div>
					<p className={labelClass}>What the run did</p>
					<ol className="mt-2 min-h-[8.5rem] space-y-1 font-mono text-xs leading-5 text-zinc-600">
						{visibleNotes.map((n) => (
							<li key={`${n.frame}-${n.who}`}>
								<span className="inline-block w-[5.5rem] text-zinc-500">
									{n.who}
								</span>
								<span className={n.warn ? "text-orange-700" : undefined}>
									{n.warn ? "WARN " : ""}
									{n.text}
								</span>
							</li>
						))}
					</ol>
				</div>
				<div className="sm:w-48">
					<p className={labelClass}>Roster</p>
					<ul className="mt-2 space-y-1 text-xs leading-5 text-zinc-600">
						{ROSTER.map((m) => (
							<li key={m.id}>
								<span className="font-medium text-zinc-800">{m.name}</span>{" "}
								{m.skill}
							</li>
						))}
					</ul>
				</div>
			</div>

			<p className="mt-6 border-t border-zinc-200 pt-4 text-xs leading-relaxed text-zinc-500">
				Stages arrive one after another over SSE, so the board fills in as each
				worker finishes. Proposals enter as proposed and become work only when a
				person accepts them.
			</p>
		</figure>
	);
}
