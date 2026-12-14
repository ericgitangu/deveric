// Builds public/icons/tech.svg (one sprite for every language, framework and
// architecture mark on /projects) and app/lib/projects/tech-icons.json (each
// brand mark's name, brand colour, display colour and source).
//
// Brand marks come from their maintained, licensed sources rather than being
// redrawn: Simple Icons (CC0-1.0, each icon traced from the brand's own asset)
// and, for marks Simple Icons does not carry (Java, C#), Devicon
// (MIT). Neither package is a dependency of the site; install them anywhere and
// pass their node_modules folder:
//
//   npm i --prefix /tmp/tech-icons simple-icons@16.41.0 devicon@2.18.0
//   node scripts/build-tech-icons.mjs /tmp/tech-icons/node_modules
//
// The output is committed, so builds and the lockfile never need them.

import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { ARCHITECTURE_ICONS } from "./architecture-icons.mjs";

const modules = process.argv[2];
if (!modules) {
	console.error("usage: node scripts/build-tech-icons.mjs <node_modules with simple-icons and devicon>");
	process.exit(1);
}
const require = createRequire(join(resolve(modules), "_"));
const si = require("simple-icons");
const siVersion = JSON.parse(readFileSync(join(resolve(modules), "simple-icons", "package.json"), "utf8")).version;
const deviconDir = join(resolve(modules), "devicon");
const deviconVersion = JSON.parse(readFileSync(join(deviconDir, "package.json"), "utf8")).version;
const devicons = JSON.parse(readFileSync(join(deviconDir, "devicon.json"), "utf8"));

// Sprite id -> source. Simple Icons slugs, or devicon:<name>.
const BRAND = {
	typescript: "typescript",
	javascript: "javascript",
	python: "python",
	rust: "rust",
	go: "go",
	java: "devicon:java",
	csharp: "devicon:csharp",
	cplusplus: "cplusplus",
	kotlin: "kotlin",
	clojure: "clojure",
	elixir: "elixir",
	solidity: "solidity",
	php: "php",
	nextdotjs: "nextdotjs",
	react: "react",
	tailwindcss: "tailwindcss",
	shadcnui: "shadcnui",
	tanstack: "tanstack",
	redux: "redux",
	mui: "mui",
	bootstrap: "bootstrap",
	vite: "vite",
	electron: "electron",
	jetpackcompose: "jetpackcompose",
	fastapi: "fastapi",
	django: "django",
	sqlalchemy: "sqlalchemy",
	langgraph: "langgraph",
	express: "express",
	fastify: "fastify",
	prisma: "prisma",
	springboot: "springboot",
	dotnet: "dotnet",
	blazor: "blazor",
	tokio: "tokio",
};

// --- colour: lift a brand colour until it reads clearly on black (4.5:1).
const hexToRgb = (h) => [0, 2, 4].map((i) => parseInt(h.replace("#", "").slice(i, i + 2), 16));
const lum = ([r, g, b]) => {
	const c = [r, g, b].map((v) => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const onBlack = (rgb) => (lum(rgb) + 0.05) / 0.05;
const toHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
function displayColor(hex) {
	let rgb = hexToRgb(hex);
	// Greys and blacks (Rust, Next.js) go straight to the site's light zinc.
	const [r, g, b] = rgb;
	if (Math.max(r, g, b) - Math.min(r, g, b) < 24 && onBlack(rgb) < 4.5) return "#e4e4e7";
	for (let t = 0; onBlack(rgb) < 4.5 && t <= 1; t += 0.05) {
		rgb = hexToRgb(hex).map((v) => v + (255 - v) * t);
	}
	return toHex(rgb).toUpperCase();
}

const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function deviconSymbol(name) {
	const entry = devicons.find((d) => d.name === name);
	if (!entry) throw new Error(`devicon has no ${name}`);
	const svg = readFileSync(join(deviconDir, "icons", name, `${name}-plain.svg`), "utf8");
	const viewBox = svg.match(/viewBox="([^"]+)"/)[1];
	// Plain variants are one colour; drop it so the mark takes currentColor.
	const inner = svg
		.replace(/^[\s\S]*?<svg[^>]*>/, "")
		.replace(/<\/svg>\s*$/, "")
		.replace(/\sfill="[^"]*"/g, "")
		.replace(/\sstyle="[^"]*"/g, "")
		.replace(/<title>[\s\S]*?<\/title>/g, "")
		.trim();
	return {
		viewBox,
		inner,
		meta: {
			title: entry.name,
			hex: entry.color.toUpperCase(),
			source: `https://github.com/devicons/devicon/tree/v${deviconVersion}/icons/${name}`,
			license: "MIT (Devicon)",
		},
	};
}

function simpleIconSymbol(slug) {
	const key = `si${slug[0].toUpperCase()}${slug.slice(1)}`;
	const icon = si[key];
	if (!icon) throw new Error(`simple-icons has no ${slug}`);
	return {
		viewBox: "0 0 24 24",
		inner: `<path d="${icon.path}"/>`,
		meta: {
			title: icon.title,
			hex: `#${icon.hex}`,
			source: icon.source,
			license: "CC0-1.0 (Simple Icons)",
		},
	};
}

const symbols = [];
const meta = {};
for (const [id, src] of Object.entries(BRAND)) {
	const s = src.startsWith("devicon:") ? deviconSymbol(src.slice(8)) : simpleIconSymbol(src);
	// Devicon names are lower-case slugs; use each language's own spelling.
	if (src === "devicon:csharp") s.meta.title = "C#";
	if (src === "devicon:java") s.meta.title = "Java";
	meta[id] = { ...s.meta, display: displayColor(s.meta.hex) };
	symbols.push(
		`<symbol id="${id}" viewBox="${s.viewBox}" fill="currentColor"><title>${escape(s.meta.title)}</title>${s.inner}</symbol>`,
	);
}
for (const [id, inner] of Object.entries(ARCHITECTURE_ICONS)) {
	symbols.push(
		`<symbol id="${id}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${inner}</symbol>`,
	);
}

const header = `<!--
  Tech marks for developer.ericgitangu.com/projects. Generated by
  scripts/build-tech-icons.mjs; do not edit by hand.
  Brand marks: Simple Icons ${siVersion} (CC0-1.0, https://simpleicons.org) and
  Devicon ${deviconVersion} (MIT, https://devicon.dev, Copyright (c) 2015 konpa,
  permission notice: https://github.com/devicons/devicon/blob/v${deviconVersion}/LICENSE).
  Marks are trademarks of their owners and are used only to name each technology.
  Architecture drawings (arch-*): original to this site.
-->`;
writeFileSync(
	"public/icons/tech.svg",
	`<svg xmlns="http://www.w3.org/2000/svg">\n${header}\n${symbols.join("\n")}\n</svg>\n`,
);
writeFileSync("app/lib/projects/tech-icons.json", `${JSON.stringify(meta, null, "\t")}\n`);
console.log(`wrote ${symbols.length} symbols`);
