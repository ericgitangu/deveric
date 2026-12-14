import { defineDocumentType, makeSource } from "contentlayer2/source-files";
import remarkGfm from "remark-gfm";
import rehypePrettyCode from "rehype-pretty-code";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";

/** @type {import('contentlayer2/source-files').ComputedFields} */
const computedFields = {
	path: {
		type: "string",
		resolve: (doc) => `/${doc._raw.flattenedPath}`,
	},
	slug: {
		type: "string",
		resolve: (doc) => doc._raw.flattenedPath.split("/").slice(1).join("/"),
	},
};

export const Project = defineDocumentType(() => ({
	name: "Project",
	filePathPattern: "./projects/**/*.mdx",
	contentType: "mdx",

	fields: {
		published: {
			type: "boolean",
		},
		title: {
			type: "string",
			required: true,
		},
		description: {
			type: "string",
			required: true,
		},
		date: {
			type: "date",
		},
		url: {
			type: "string",
		},
		repository: {
			type: "string",
		},
		featured: {
			type: "boolean",
			required: false,
		},
		// Optional SERP/preview description (<= 158 chars). Falls back to
		// description, which is cut at a word boundary for meta tags.
		seoDescription: {
			type: "string",
			required: false,
		},
		// Optional static share card under public/ (1200x630). Overrides the
		// generated per-project card.
		image: {
			type: "string",
			required: false,
		},
		// Filter tags for /projects. Ids come from app/lib/projects/taxonomy.ts;
		// the listing throws at build time on an unknown id.
		languages: { type: "list", of: { type: "string" }, required: false },
		frameworks: { type: "list", of: { type: "string" }, required: false },
		architectures: { type: "list", of: { type: "string" }, required: false },
	},
	computedFields,
}));

export const Post = defineDocumentType(() => ({
	name: "Post",
	filePathPattern: "./blog/**/*.mdx",
	contentType: "mdx",
	fields: {
		published: { type: "boolean" },
		title: { type: "string", required: true },
		description: { type: "string", required: true },
		date: { type: "date", required: true },
		tags: { type: "list", of: { type: "string" } },
		// Optional static share card under public/ (1200x630). Without it a post
		// shares the site-wide card.
		image: { type: "string", required: false },
	},
	computedFields,
}));

export const Page = defineDocumentType(() => ({
	name: "Page",
	filePathPattern: "pages/**/*.mdx",
	contentType: "mdx",
	fields: {
		title: {
			type: "string",
			required: true,
		},
		description: {
			type: "string",
		},
	},
	computedFields,
}));

export default makeSource({
	contentDirPath: "./content",
	// The stand-up ledger lives in content/ but is a record, not a document type.
	contentDirExclude: [".standup-ledger.md"],
	documentTypes: [Page, Project, Post],
	mdx: {
		remarkPlugins: [remarkGfm],
		rehypePlugins: [
			rehypeSlug,
			[
				rehypePrettyCode,
				{
					theme: "github-dark",
					onVisitLine(node) {
						// Prevent lines from collapsing in `display: grid` mode, and allow empty
						// lines to be copy/pasted
						if (node.children.length === 0) {
							node.children = [{ type: "text", value: " " }];
						}
					},
					onVisitHighlightedLine(node) {
						node.properties.className.push("line--highlighted");
					},
					onVisitHighlightedWord(node) {
						node.properties.className = ["word--highlighted"];
					},
				},
			],
			[
				rehypeAutolinkHeadings,
				{
					properties: {
						className: ["subheading-anchor"],
						ariaLabel: "Link to section",
					},
				},
			],
		],
	},
});
