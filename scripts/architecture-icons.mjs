// Architecture drawings for /projects filters: this site's own, 24x24 line
// art in currentColor. Each one sketches the pattern rather than a brand, so
// it reads at chip size. Used by scripts/build-tech-icons.mjs.

const cube = (x, y, s = 1) => {
	const p = (dx, dy) => `${+(x + dx * s).toFixed(2)} ${+(y + dy * s).toFixed(2)}`;
	return `<path d="M${p(0, -4)}L${p(3.5, -2)}V${p(3.5, 2)}L${p(0, 4)}L${p(-3.5, 2)}V${p(-3.5, -2)}Z M${p(-3.5, -2)}L${p(0, 0)}L${p(3.5, -2)} M${p(0, 0)}V${p(0, 4)}"/>`;
};

const person = (cx) =>
	`<circle cx="${cx}" cy="10" r="1.6"/><path d="M${cx - 1.9} 15.5a1.9 1.9 0 0 1 3.8 0"/>`;

export const ARCHITECTURE_ICONS = {
	"arch-microservices":
		'<rect x="2" y="2" width="7" height="7" rx="1.5"/><rect x="15" y="2" width="7" height="7" rx="1.5"/><rect x="2" y="15" width="7" height="7" rx="1.5"/><rect x="15" y="15" width="7" height="7" rx="1.5"/><path d="M9 5.5h6M9 18.5h6M5.5 9v6M18.5 9v6"/>',
	"arch-serverless":
		'<path d="M7 19h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.6 4.75 4.75 0 0 0 7 19z"/><path d="M12.8 11.2 10.8 14.6h2.6l-1.9 3.2"/>',
	"arch-event-driven":
		'<path d="M2 12h20"/><path d="M19 9.5 21.5 12 19 14.5"/><circle cx="5" cy="4.5" r="2"/><path d="M5 6.5V12"/><circle cx="12" cy="19.5" r="2"/><path d="M12 12v5.5"/><circle cx="19" cy="19.5" r="2"/><path d="M17 12.2v.1"/><path d="M19 15v2.5"/>',
	"arch-cqrs":
		'<path d="M12 2v3.5M12 5.5 6.5 10M12 5.5l5.5 4.5"/><ellipse cx="6" cy="13" rx="3.5" ry="1.5"/><path d="M2.5 13v6c0 .83 1.57 1.5 3.5 1.5s3.5-.67 3.5-1.5v-6"/><ellipse cx="18" cy="13" rx="3.5" ry="1.5"/><path d="M14.5 13v6c0 .83 1.57 1.5 3.5 1.5s3.5-.67 3.5-1.5v-6"/><path d="M10.5 17h3" stroke-dasharray="1 1.5"/>',
	"arch-bff":
		'<rect x="2" y="3" width="9" height="6.5" rx="1"/><path d="M5 12h3"/><rect x="3.5" y="14" width="5" height="8" rx="1"/><rect x="15" y="8" width="7" height="8" rx="1.5"/><path d="M15 11.5h7"/><path d="M11 6.5l4 3M8.5 18l6.5-3"/>',
	"arch-hexagonal":
		'<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><circle cx="12" cy="12" r="2.6"/><rect x="2.7" y="10.5" width="3" height="3" rx=".6"/><rect x="18.3" y="10.5" width="3" height="3" rx=".6"/><path d="M5.7 12h3.7M14.6 12h3.7"/>',
	"arch-multi-tenant": `<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M8.7 4v16M15.3 4v16"/>${person(5.35)}${person(12)}${person(18.65)}`,
	"arch-multi-agent":
		'<circle cx="12" cy="4.5" r="2.5"/><circle cx="4.5" cy="18.5" r="2.5"/><circle cx="12" cy="19.5" r="2.5"/><circle cx="19.5" cy="18.5" r="2.5"/><path d="M10.7 6.7 5.8 16.3M12 7v10M13.3 6.7l4.9 9.6"/>',
	"arch-rag":
		'<path d="M3.5 2.5h7l3 3v8.5h-10z"/><path d="M10.5 2.5v3h3"/><path d="M6 8.5h4.5M6 11.5h3"/><circle cx="15.5" cy="15.5" r="3.5"/><path d="M18 18l3.5 3.5"/><path d="M19.5 2v4M17.5 4h4"/>',
	"arch-realtime":
		'<path d="M2 8h16"/><path d="M15 5l3 3-3 3"/><path d="M22 16H6"/><path d="M9 13l-3 3 3 3"/>',
	"arch-pwa":
		'<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M10.5 19h3"/><path d="M12 6.5v6.5M9.3 10.5 12 13.2l2.7-2.7"/>',
	"arch-static":
		'<path d="M7.5 2.5h8.5l4 4v12h-12.5z"/><path d="M16 2.5v4h4"/><path d="M4.5 6v15.5h11"/><path d="M13.5 9 11.6 12.5h2.8l-1.9 3.5"/>',
	"arch-headless":
		'<rect x="2" y="2.5" width="20" height="8" rx="1.5"/><path d="M5 6.5h.01M8 6.5h.01"/><path d="M12 10.5v4" stroke-dasharray="1 1.8"/><rect x="5" y="14.5" width="14" height="7" rx="1.5"/><path d="M8 18h8"/>',
	"arch-monorepo":
		'<path d="M2 6.5A1.5 1.5 0 0 1 3.5 5H9l2 2h9.5A1.5 1.5 0 0 1 22 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 18.5z"/><rect x="5" y="11" width="4" height="5.5" rx=".8"/><rect x="10" y="11" width="4" height="5.5" rx=".8"/><rect x="15" y="11" width="4" height="5.5" rx=".8"/>',
	"arch-mvc":
		'<rect x="9.5" y="2" width="5" height="5" rx="1"/><rect x="2" y="16" width="5" height="5" rx="1"/><rect x="17" y="16" width="5" height="5" rx="1"/><path d="M10.5 7 5.5 16M13.5 7l5 9M7 18.5h10"/>',
	"arch-data-pipeline":
		'<path d="M2 4h20l-7 8v6l-6 3v-9z"/><path d="M6 8h12"/>',
	"arch-blockchain": `${cube(12, 6)}${cube(5.5, 17)}${cube(18.5, 17)}<path d="M9.5 10.5 8 12.5M14.5 10.5 16 12.5M9.5 18.5h5"/>`,
};
