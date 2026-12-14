const defaultTheme = require("tailwindcss/defaultTheme");

/** @type {import('tailwindcss').Config} */
module.exports = {
	content: [
		"./app/**/*.{js,ts,jsx,tsx}",
		"./mdx-components.tsx",
		"content/**/*.mdx",
	],

	theme: {
		extend: {
			typography: {
				DEFAULT: {
					css: {
						"code::before": {
							content: '""',
						},
						"code::after": {
							content: '""',
						},
					},
				},
				quoteless: {
					css: {
						"blockquote p:first-of-type::before": { content: "none" },
						"blockquote p:first-of-type::after": { content: "none" },
					},
				},
			},
			fontFamily: {
				sans: ["var(--font-inter)", ...defaultTheme.fontFamily.sans],
				display: ["var(--font-calsans)"],
			},
			backgroundImage: {
				"gradient-radial":
					"radial-gradient(50% 50% at 50% 50%, var(--tw-gradient-stops))",
				"gradient-conic":
					"conic-gradient(from 0deg, var(--tw-gradient-stops))",
			},
			animation: {
				// Both entrances keep content painted from the first frame (opacity never
				// sits at 0) and animate only transform/opacity, so the hero text is the
				// LCP at first paint and the animation stays on the compositor.
				"fade-in": "fade-in 0.8s ease-out both",
				title: "title 1.2s cubic-bezier(0.22, 1, 0.36, 1) both",
				// Home-page name reveal, same timing as the original letter-spacing
				// title animation; see app/components/TrackingIn.tsx.
				"tracking-in": "tracking-in 3s ease-out both",
				"fade-left": "fade-left 3s ease-in-out forwards",
				"fade-right": "fade-right 3s ease-in-out forwards",
				"spin-slow": "spin 3s linear infinite",
				"gradient-xy": "gradient-xy 3s ease-in-out infinite alternate",
				"glow-pulse": "glow-pulse 2s ease-in-out infinite",
				// Duration is set inline by TipFetcher (ADVANCE_MS); 12s is the fallback.
				"tip-progress": "tip-progress 12s linear forwards",
				"panel-in": "panel-in 160ms ease-out",
			},
			keyframes: {
				"panel-in": {
					"0%": { opacity: "0", transform: "translateY(-4px)" },
					"100%": { opacity: "1", transform: "translateY(0)" },
				},
				"fade-in": {
					"0%": { opacity: "0.35", transform: "translateY(6px)" },
					"100%": { opacity: "1", transform: "translateY(0)" },
				},
				"fade-left": {
					"0%": {
						transform: "translateX(100%)",
						opacity: "0%",
					},

					"30%": {
						transform: "translateX(0%)",
						opacity: "100%",
					},
					"100%": {
						opacity: "0%",
					},
				},
				"fade-right": {
					"0%": {
						transform: "translateX(-100%)",
						opacity: "0%",
					},

					"30%": {
						transform: "translateX(0%)",
						opacity: "100%",
					},
					"100%": {
						opacity: "0%",
					},
				},
				title: {
					"0%": { opacity: "0.6", transform: "scale(0.94)" },
					"100%": { opacity: "1", transform: "scale(1)" },
				},
				"tracking-in": {
					// --d is the letter's distance from the word's centre, so a 0.25em
					// offset per step matches letter-spacing: 0.25em on centred text.
					"0%": { opacity: "0", transform: "translateX(calc(var(--d, 0) * 0.25em))" },
					"25%": { opacity: "0" },
					"80%": { opacity: "1" },
					"100%": { opacity: "1", transform: "translateX(0)" },
				},
				"gradient-xy": {
					"0%": { transform: "translateX(0)" },
					"100%": { transform: "translateX(-50%)" },
				},
				"tip-progress": {
					"0%": { transform: "scaleX(0)" },
					"100%": { transform: "scaleX(1)" },
				},
				"glow-pulse": {
					"0%, 100%": {
						opacity: "0.5",
						transform: "scale(1)",
					},
					"50%": {
						opacity: "1",
						transform: "scale(1.05)",
					},
				},
			},
		},
	},
	plugins: [
		require("@tailwindcss/typography"),
		require("tailwindcss-debug-screens"),
	],
};
