// Shapes shared by the community page, its API routes and the Redis store.
// Every source can fail on its own, so each block carries its own status and
// the time it was read: the page shows what it has and says what is stale.

export type SourceStatus = "live" | "cached" | "unavailable";

export type DiscordStats = {
	members: number;
	online: number;
};

export type DiscordPost = {
	channel: string;
	text: string;
	at: string;
	url: string;
};

/** What the bot reads: the server owner's latest posts and messages per day. */
export type DiscordActivity = {
	latest: DiscordPost[];
	perDay: { day: string; messages: number }[];
	/** An invite the bot made because the permanent one stopped working. */
	invite: string | null;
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
	/** False when the source lists posts but not their reactions and comments. */
	countsKnown?: boolean;
};

export type Sourced<T> = {
	status: SourceStatus;
	/** ISO time the data was read from the source. */
	readAt: string | null;
	data: T | null;
};

export type CommunitySnapshot = {
	discord: Sourced<DiscordStats>;
	/** Only when the bot is set up (DISCORD_BOT_TOKEN, DISCORD_GUILD_ID). */
	activity: Sourced<DiscordActivity>;
	devto: Sourced<PlatformStats>;
	hashnode: Sourced<PlatformStats>;
	/**
	 * Per-slug reaction and comment totals across DEV and Hashnode. `on` names
	 * the sites that gave a non-zero number, so a label can credit only them.
	 */
	bySlug: Record<string, { reactions: number; comments: number; on?: string[] }>;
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
