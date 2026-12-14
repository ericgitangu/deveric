"use client";

import React, { useRef } from "react";
import Particles from "./components/particles";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { ScrollHint } from "./components/ScrollHint";
import { BioSection } from "./components/BioSection";
import { SkillCarousel } from "./components/SkillCarousel";
import { HapticLink } from "./components/HapticLink";
import { TrackingIn } from "./components/TrackingIn";
import { GlowButton } from "./components/GlowButton";
import { SearchTrigger } from "./components/search/SearchTrigger";
import { useHapticSnackbar } from "@/context/HapticSnackbarContext";
import { jsonLdScript, profilePageSchema } from "@/lib/structured-data";

const navigation = [
  { name: "About", href: "/about" },
  { name: "Projects", href: "/projects" },
  { name: "Certifications", href: "/certifications" },
  { name: "Contact", href: "/contact" },
  { name: "Blog", href: "/blog" },
  { name: "Community", href: "/community" },
  { name: "Journal", href: "/journal" },
  { name: "Fun", href: "/fun" },
];

export default function Home() {
  const aboutSectionRef = useRef<HTMLDivElement>(null);
  const resumeButtonRef = useRef<HTMLDivElement>(null);
  const { showSnackbar, triggerHaptic } = useHapticSnackbar();

  // Smooth scroll with custom duration (slower scroll)
  const smoothScrollTo = (element: HTMLElement | null, duration: number = 3000) => {
    if (!element) return;

    const targetPosition = element.getBoundingClientRect().top + window.scrollY - 100;
    const startPosition = window.scrollY;
    const distance = targetPosition - startPosition;
    let startTime: number | null = null;

    const easeOutQuart = (t: number): number => {
      return 1 - Math.pow(1 - t, 4);
    };

    const animation = (currentTime: number) => {
      if (startTime === null) startTime = currentTime;
      const timeElapsed = currentTime - startTime;
      const progress = Math.min(timeElapsed / duration, 1);
      const ease = easeOutQuart(progress);

      window.scrollTo(0, startPosition + distance * ease);

      if (progress < 1) {
        requestAnimationFrame(animation);
      }
    };

    requestAnimationFrame(animation);
  };

  const handleResumeClick = () => {
    const resumeLink = "https://resume.ericgitangu.com";
    window.open(resumeLink, "_blank", "noopener,noreferrer");
    showSnackbar("Opening interactive resume with AI chatbot!", "success");
  };

  const scrollToResume = () => {
    triggerHaptic("navigation");
    smoothScrollTo(resumeButtonRef.current, 4000); // 4 seconds for noticeably slower scroll
  };

  const scrollToAbout = () => {
    triggerHaptic("navigation");
    smoothScrollTo(aboutSectionRef.current, 3500); // 3.5 seconds
  };

  return (
    <div className="relative bg-gradient-to-tl from-black via-zinc-600/20 to-black">
      {/* The home page is the profile page; other routes carry their own
          page type (AboutPage, BlogPosting, CollectionPage…). */}
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: jsonLdScript([profilePageSchema()]) }}
      />
      {/* Particles Background - fixed position */}
      <Particles
        className="fixed inset-0 -z-10"
        quantity={500}
        twinkle
        constellation
      />

      {/* Hero Section - Full Viewport */}
      <section className="relative flex flex-col items-center justify-center min-h-screen px-4">
        {/* Navigation Menu */}
        <nav className="absolute top-0 left-0 right-0 py-8 animate-fade-in">
          <ul className="flex items-center justify-center gap-4 flex-wrap">
            {navigation.map((item) => (
              <li key={item.href}>
                <HapticLink
                  href={item.href}
                  className="text-sm duration-500 text-slate-400 hover:text-zinc-300"
                >
                  {item.name}
                </HapticLink>
              </li>
            ))}
          </ul>
        </nav>

        {/* Decorative Gradient Line */}
        <div className="hidden w-screen h-px animate-glow md:block animate-fade-left bg-gradient-to-r from-zinc-300/0 via-zinc-300/50 to-zinc-300/0" />

        {/* Main Heading */}
        {/* Full name in the h1 (strongest on-page signal for "Eric Gitangu"
            searches); "(deveric)" keeps the handle crawlable and sits tight
            under the name, centred on the name rather than name + photo.
            Sizes step down from md:text-9xl: the longer name overflows at md. */}
        {/* The name closes in from wide letter spacing as it fades up (see
            TrackingIn): transform and opacity only, so no layout shift. */}
        <h1
          aria-label="Eric Gitangu (deveric)"
          className="z-10 flex items-center gap-3 cursor-default font-display sm:gap-5"
        >
          <span className="flex flex-col items-center">
            <TrackingIn
              text="Eric Gitangu"
              className="text-4xl leading-none text-white text-edge-outline sm:text-6xl lg:text-8xl whitespace-nowrap"
            />{" "}
            <TrackingIn
              text="(deveric)"
              className="mt-1 text-base leading-none text-zinc-400 sm:mt-2 sm:text-xl lg:text-3xl whitespace-nowrap"
            />
          </span>
          <span aria-hidden="true" className="animate-tracking-in">
            <Image
              style={{ borderRadius: "50%" }}
              src="/favicon.png"
              width={75}
              height={75}
              alt="Eric Gitangu's photo"
            />
          </span>
        </h1>

        {/* Decorative Gradient Line */}
        <div className="hidden w-screen h-px animate-glow md:block animate-fade-right bg-gradient-to-r from-zinc-300/0 via-zinc-300/50 to-zinc-300/0" />

        {/* Executive Summary */}
        <div className="my-8 mx-8 text-center animate-fade-in max-w-2xl">
          <h2 className="text-sm md:text-base text-slate-400">
            I'm Eric Gitangu <span className="font-semibold">(Deveric)</span>, an
            experienced engineering leader skilled in architecting scalable
            systems, driving technical strategy, and building high-performing
            teams and solutions.
          </h2>
        </div>

        {/* Site search: opens the same palette as ⌘K / Ctrl K, so visitors
            can go straight to a topic ("kafka", "payments") from the hero. */}
        <div className="w-full max-w-md px-4 mb-8 animate-fade-in">
          <SearchTrigger />
        </div>

        {/* Explore Button - Scrolls to Resume CTA */}
        <div className="animate-fade-in">
          <GlowButton
            onClick={scrollToResume}
            ariaLabel="Explore my journey and skills"
          >
            Explore My Journey
            <ChevronDown className="w-5 h-5 animate-bounce" />
          </GlowButton>
        </div>

        {/* Scroll Hint */}
        <div className="mt-8 flex justify-center">
          <ScrollHint onClick={scrollToAbout} />
        </div>
      </section>

      {/* About Section */}
      <section
        ref={aboutSectionRef}
        className="relative flex flex-col items-center px-4 py-12"
      >
        {/* Section Title */}
        <h2 className="text-3xl md:text-5xl text-transparent bg-white text-edge-outline font-display bg-clip-text mb-8 animate-fade-in">
          About Me
        </h2>

        {/* Divider */}
        <div className="w-full max-w-md h-px bg-gradient-to-r from-zinc-300/0 via-zinc-300/50 to-zinc-300/0 mb-12" />

        {/* Bio Section */}
        <div className="animate-fade-in mb-16">
          <BioSection />
        </div>

        {/* Skills Section */}
        <div className="w-full animate-fade-in">
          <h3 className="text-center text-xl md:text-2xl font-display text-zinc-100 mb-8">
            Areas of Expertise
          </h3>
          <SkillCarousel />
        </div>

        {/* Primary Resume CTA */}
        <div ref={resumeButtonRef} className="mt-16 animate-fade-in">
          <GlowButton
            onClick={handleResumeClick}
            ariaLabel="View my Interactive Resume with AI Chatbot"
          >
            View Interactive Resume
          </GlowButton>
        </div>
      </section>
    </div>
  );
}
