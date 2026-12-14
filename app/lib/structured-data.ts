// JSON-LD helpers for developer.ericgitangu.com — Person, ProfilePage, WebSite, Breadcrumb,
// CreativeWork. Each page injects the schemas relevant to its content type so
// Google can render rich-result entries (sitelinks, breadcrumbs, person card).

import { DISCORD_INVITE } from "../data/community";

const PERSON = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Eric Gitangu",
  alternateName: ["Deveric", "ericgitangu"],
  jobTitle: "Senior Full Stack Engineer, Architecture and Security",
  worksFor: { "@type": "Organization", name: "Moovn Technologies" },
  description:
    "Senior software engineer with 11 years in production systems across fintech, healthcare, energy access, logistics and application security. Designs distributed, event-driven platforms. Polyglot — TypeScript, Java, PHP, Python, Rust, Go and C#.",
  url: "https://developer.ericgitangu.com",
  image: "https://developer.ericgitangu.com/ericgitangu.jpeg",
  email: "deveric@unicorns.run",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Nairobi",
    addressCountry: "KE",
  },
  sameAs: [
    "https://github.com/ericgitangu",
    "https://www.linkedin.com/in/ericgitangu",
    "https://x.com/dev_ericgitangu",
    "https://dev.to/ericgitangu",
    "https://www.reddit.com/user/Dev_Eric_Gitangu",
    "https://discord.com/users/637500198976880670",
    "https://www.quora.com/profile/Eric-Gitangu-3",
    "https://resume.ericgitangu.com",
    "https://blog.ericgitangu.com",
  ],
  knowsLanguage: ["en", "sw"],
  nationality: { "@type": "Country", name: "Kenya" },
  alumniOf: {
    "@type": "CollegeOrUniversity",
    name: "University of Massachusetts Lowell",
    sameAs: "https://www.uml.edu",
  },
  award: [
    "Google UNCF Scholarship (2011)",
    "Microsoft Scholarship (2012)",
  ],
  subjectOf: {
    "@type": "BlogPosting",
    headline: "Hats off to the 2011 Google UNCF scholarship recipients",
    url: "https://students.googleblog.com/2011/08/hats-off-to-2011-google-uncf.html",
    publisher: { "@type": "Organization", name: "Google" },
    datePublished: "2011-08-25",
  },
  hasOccupation: {
    "@type": "Occupation",
    name: "Software Engineering Lead / Architect",
  },
} as const;

export function personSchema() {
  return PERSON;
}

export function websiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Eric Gitangu — developer.ericgitangu.com",
    alternateName: "Eric Gitangu Portfolio",
    url: "https://developer.ericgitangu.com",
    description:
      "Personal site of Eric Gitangu — projects, blog, journal, certifications.",
    inLanguage: "en-US",
    author: PERSON,
  };
}

export function profilePageSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    // Google's ProfilePage check wants full ISO 8601 datetimes here; a bare
    // date is flagged "Invalid datetime value".
    dateCreated: "2023-01-01T00:00:00Z",
    dateModified: new Date().toISOString(),
    mainEntity: PERSON,
  };
}

export function breadcrumbSchema(
  trail: { name: string; href: string }[],
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((t, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: t.name,
      item: `https://developer.ericgitangu.com${t.href}`,
    })),
  };
}

export function projectListSchema(
  projects: { slug: string; title: string; description: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Projects — Eric Gitangu",
    url: "https://developer.ericgitangu.com/projects",
    description:
      "Production-ready public projects across Rust, Go, TypeScript, Python, .NET, and Java — fintech, AI/ML, distributed systems, and developer tooling.",
    author: PERSON,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: projects.length,
      itemListElement: projects.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `https://developer.ericgitangu.com/projects/${p.slug}`,
        name: p.title,
        description: p.description,
      })),
    },
  };
}

export function projectSchema(p: {
  slug: string;
  title: string;
  description: string;
  date?: string;
  technologies?: string[];
  /** Frameworks and architecture, as schema.org keywords. */
  keywords?: string[];
  repository?: string;
  demo?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    name: p.title,
    description: p.description,
    url: `https://developer.ericgitangu.com/projects/${p.slug}`,
    codeRepository: p.repository,
    sameAs: p.demo,
    author: PERSON,
    creator: PERSON,
    dateCreated: p.date,
    programmingLanguage: p.technologies?.length ? p.technologies : undefined,
    keywords: p.keywords?.length ? p.keywords.join(", ") : undefined,
    isPartOf: {
      "@type": "WebSite",
      name: "Eric Gitangu — developer.ericgitangu.com",
      url: "https://developer.ericgitangu.com",
    },
  };
}

export function blogListSchema(
  posts: { slug: string; title: string; description: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Engineering blog — Eric Gitangu",
    url: "https://developer.ericgitangu.com/blog",
    description:
      "Daily engineering notes by Eric Gitangu: real problems taken from diagnosis to production across architecture, payments, security and delivery pipelines.",
    author: PERSON,
    blogPost: posts.map((p) => ({
      "@type": "BlogPosting",
      headline: p.title,
      description: p.description,
      url: `https://developer.ericgitangu.com/blog/${p.slug}`,
    })),
  };
}

export function blogPostingSchema(p: {
  slug: string;
  title: string;
  description: string;
  date: string;
  tags?: string[];
}) {
  const url = `https://developer.ericgitangu.com/blog/${p.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: p.title,
    description: p.description,
    url,
    mainEntityOfPage: url,
    datePublished: p.date,
    dateModified: p.date,
    keywords: p.tags,
    inLanguage: "en-US",
    author: PERSON,
    publisher: PERSON,
    isPartOf: {
      "@type": "Blog",
      name: "Engineering blog — Eric Gitangu",
      url: "https://developer.ericgitangu.com/blog",
    },
  };
}

export function aboutPageSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: "About Eric Gitangu",
    url: "https://developer.ericgitangu.com/about",
    mainEntity: PERSON,
  };
}

export function contactPageSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "Contact Eric Gitangu",
    url: "https://developer.ericgitangu.com/contact",
    mainEntity: PERSON,
  };
}

export function communityPageSchema({ description }: { description: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Deveric Engineering on Discord",
    url: "https://developer.ericgitangu.com/community",
    description,
    about: {
      "@type": "Organization",
      name: "Deveric Engineering",
      url: "https://developer.ericgitangu.com/community",
      sameAs: [DISCORD_INVITE],
      founder: PERSON,
    },
  };
}

// Convenience: drop a script tag with one or more schemas inline.
export function jsonLdScript(schemas: object | object[]): string {
  return JSON.stringify(Array.isArray(schemas) ? schemas : [schemas]);
}
