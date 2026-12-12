// Shapes shared by the community page, its API routes and the Redis store.
// Every source can fail on its own, so each block carries its own status and
// the time it was read: the page shows what it has and says what is stale.

export type SourceStatus = "live" | "cached" | "unavailable";

export type DiscordStats = {
	members: number;
	online: number;
};

export type ExternalPost = {
	title: string;
	url: string;
	publishedAt: string;
	reactions: number;
	comments: number;
	/** Slug of the matching post on this site, when the copy is canonical to it. */
	slug: string | null;
};

export type PlatformStats = {
	posts: number;
	reactions: number;
	comments: number;
	followers: number | null;
	top: ExternalPost[];
	/** Reactions and comments per site post, for copies canonical to this site. */
	bySlug: Record<string, { reactions: number; comments: number }>;
};

export type Sourced<T> = {
	status: SourceStatus;
	/** ISO time the data was read from the source. */
	readAt: string | null;
	data: T | null;
};

export type CommunitySnapshot = {
	discord: Sourced<DiscordStats>;
	devto: Sourced<PlatformStats>;
	hashnode: Sourced<PlatformStats>;
	/** Per-slug reaction and comment totals across DEV and Hashnode. */
	bySlug: Record<string, { reactions: number; comments: number }>;
	builtAt: string;
};

/** One point of the engagement time series, kept in Redis. */
export type SeriesPoint = {
	t: number;
	members: number | null;
	online: number | null;
	reactions: number;
	comments: number;
};

export const REACTION_KINDS = ["fire", "clap", "brain"] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];
export type ReactionCounts = Record<ReactionKind, number>;
