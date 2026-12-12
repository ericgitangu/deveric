import { Navigation } from "./nav";

export type LegalSection = { heading: string; body: string[] };

/** Plain, server-rendered text page for the privacy policy and terms. */
export function LegalPage({
	title,
	updated,
	intro,
	sections,
}: {
	title: string;
	updated: string;
	intro: string;
	sections: LegalSection[];
}) {
	return (
		<div className="relative min-h-screen bg-gradient-to-tl from-black via-zinc-600/20 to-black">
			<Navigation />
			<main className="relative z-10 mx-auto max-w-3xl px-6 pt-32 pb-24">
				<h1 className="font-display text-4xl text-zinc-100 sm:text-5xl">{title}</h1>
				<p className="mt-3 text-sm text-zinc-500">Last updated {updated}</p>
				<p className="mt-8 leading-relaxed text-zinc-300">{intro}</p>
				{sections.map((s) => (
					<section key={s.heading} className="mt-10">
						<h2 className="text-xl font-semibold text-zinc-100">{s.heading}</h2>
						{s.body.map((p) => (
							<p key={p.slice(0, 40)} className="mt-3 leading-relaxed text-zinc-400">
								{p}
							</p>
						))}
					</section>
				))}
			</main>
		</div>
	);
}
