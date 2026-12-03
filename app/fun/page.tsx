"use client";

import dynamic from "next/dynamic";
import React from "react";
import Particles from "@/components/particles";
import { Navigation } from "@/components/nav";

// The game (canvas + its leaderboard DataGrid) and the educational tips are the
// heavy, fully interactive parts of this page, and nothing above the fold needs
// them before paint. Load them on the client after first paint so they don't
// block FCP/LCP or inflate initial hydration — the main Real Experience Score
// lever on /fun. The game slot keeps a square footprint so there's no shift.
const SnakeGame = dynamic(() => import("@/components/SnakeGame"), {
	ssr: false,
	loading: () => (
		<div
			className="aspect-square w-[min(400px,80vw)] rounded-xl border border-zinc-700/60 bg-zinc-900/40 animate-pulse"
			aria-hidden="true"
		/>
	),
});

const TipFetcher = dynamic(() => import("@/components/TipFetcher"), {
	ssr: false,
});

const FunPage: React.FC = () => {
	return (
		<div className="relative w-screen min-h-screen overflow-hidden bg-gradient-to-tl from-black via-zinc-600/20 to-black flex flex-col md:flex-row items-center justify-center p-4">
			<Navigation />
			{/* Page has no visible title (the game is the page); screen readers
			    and crawlers still get one h1. */}
			<h1 className="sr-only">Snake game by Eric Gitangu</h1>
			{/* Particles Background */}
			<Particles
				className="absolute inset-0 -z-10 animate-fade-in"
				quantity={50}
			/>

			{/* Main Content */}
			<div className="flex flex-col md:flex-row items-center justify-center w-full space-y-8 md:space-y-0 md:space-x-8">
				{/* Snake Game Section (lazy-loaded; the leaderboard lives inside it) */}
				<div className="flex flex-col items-center">
					<SnakeGame />
				</div>
			</div>

			{/* Educational Tips at the Bottom (Visible on all screens) */}
			<TipFetcher />
		</div>
	);
};

export default FunPage;
