"use client";
import { ArrowLeft, Search } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { HapticLink } from "./HapticLink";
import { openSiteSearch } from "./search/openSiteSearch";
import { ShortcutHint } from "./search/ShortcutHint";

export const Navigation: React.FC = () => {
	const ref = useRef<HTMLElement>(null);
	const [isIntersecting, setIntersecting] = useState(true);

	useEffect(() => {
		if (!ref.current) return;
		const observer = new IntersectionObserver(([entry]) =>
			setIntersecting(entry.isIntersecting),
		);

		observer.observe(ref.current);
		return () => observer.disconnect();
	}, []);

	return (
		<header ref={ref}>
			<div
				className={`my-4 fixed inset-x-0 top-0 z-50 backdrop-blur  duration-200 border-b  ${
					isIntersecting
						? "bg-zinc-900/0 border-transparent"
						: "bg-zinc-900/500  border-zinc-400 "
				}`}
			>
				<div className="container flex flex-row-reverse items-center justify-between p-2 top-0 mx-auto">
					<div className="flex min-w-0 justify-between gap-1.5 sm:gap-2 overflow-x-auto whitespace-nowrap pr-4 sm:pr-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_right,black_85%,transparent)] sm:[mask-image:none]">
						<HapticLink
							href="/certifications"
							className="duration-200 text-zinc-400 hover:text-zinc-100 text-xs sm:text-sm"
						>
							Certifications
						</HapticLink>
						<HapticLink
							href="/projects"
							className="duration-200 text-zinc-400 hover:text-zinc-100 text-xs sm:text-sm"
						>
							Projects
						</HapticLink>
						<HapticLink
							href="/contact"
							className="duration-200 text-zinc-400 hover:text-zinc-100 text-xs sm:text-sm"
						>
							Contact
						</HapticLink>
						<HapticLink
							href="/blog"
							className="duration-200 text-zinc-400 hover:text-zinc-100 text-xs sm:text-sm"
						>
							Blog
						</HapticLink>
						<HapticLink
							href="/community"
							className="duration-200 text-zinc-400 hover:text-zinc-100 text-xs sm:text-sm"
						>
							Community
						</HapticLink>
						<HapticLink
							href="/journal"
							className="duration-200 text-zinc-400 hover:text-zinc-100 text-xs sm:text-sm"
						>
							Journal
						</HapticLink>
						<HapticLink
							href="/fun"
							className="duration-200 text-zinc-400 hover:text-zinc-100 text-xs sm:text-sm"
						>
							Fun
						</HapticLink>
					</div>

					<div className="flex shrink-0 items-center gap-2 sm:gap-3">
						<HapticLink
							href="/"
							aria-label="Home"
							className="duration-200 text-zinc-300 hover:text-zinc-100 text-sm"
						>
							<ArrowLeft className="w-6 h-6" aria-hidden="true" />
						</HapticLink>
						<button
							type="button"
							onClick={() => openSiteSearch()}
							aria-label="Search the site"
							className="flex items-center gap-2 p-1 duration-200 rounded-md text-zinc-400 hover:text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
						>
							<Search className="w-5 h-5" aria-hidden="true" />
							<ShortcutHint className="hidden md:inline-block" />
						</button>
					</div>
				</div>
			</div>
		</header>
	);
};
