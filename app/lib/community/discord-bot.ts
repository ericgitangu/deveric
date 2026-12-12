import "server-only";
import type { DiscordActivity, DiscordPost, DiscordStats } from "./types";

// The Deveric Engineering bot, over Discord's REST API (no gateway, so it
// runs on serverless). It needs DISCORD_BOT_TOKEN and DISCORD_GUILD_ID, the
// bot added to the server with View Channels, Read Message History and
// Create Invite, and the Message Content intent on. Without them every call
// here reports "not configured" and the page uses the public invite counts.

const API = "https://discord.com/api/v10";
const TIMEOUT_MS = 4000;
const CHANNELS = ["projects", "blogs"];
const PER_CHANNEL = 50;
const LATEST_N = 4;

export function botConfigured(): boolean {
	return !!(process.env.DISCORD_BOT_TOKEN ?? "").trim() && !!guildId();
}

function guildId(): string {
	const id = (process.env.DISCORD_GUILD_ID ?? "").trim();
	return /^\d{17,20}$/.test(id) ? id : "";
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
	const res = await fetch(`${API}${path}`, {
		...init,
		signal: AbortSignal.timeout(TIMEOUT_MS),
		cache: "no-store",
		headers: {
			authorization: `Bot ${(process.env.DISCORD_BOT_TOKEN ?? "").trim()}`,
			"content-type": "application/json",
			"user-agent": "DevericCommunityBot (https://developer.ericgitangu.com, 1.0)",
			...(init?.headers ?? {}),
		},
	});
	if (!res.ok) throw new Error(`Discord ${path.split("?")[0]} answered ${res.status}`);
	return res.json() as Promise<T>;
}

type Guild = { owner_id: string; approximate_member_count?: number; approximate_presence_count?: number };
type Channel = { id: string; name: string; type: number };
type Message = { id: string; content: string; timestamp: string; author: { id: string; bot?: boolean } };

export async function fetchGuildCounts(): Promise<DiscordStats & { ownerId: string }> {
	if (!botConfigured()) throw new Error("bot not configured");
	const g = await call<Guild>(`/guilds/${guildId()}?with_counts=true`);
	if (typeof g.approximate_member_count !== "number") throw new Error("guild had no counts");
	return {
		members: g.approximate_member_count,
		online: g.approximate_presence_count ?? 0,
		ownerId: g.owner_id,
	};
}

/** First line of a message, without links, mentions or markdown, for a preview. */
function preview(content: string): string {
	const line =
		content
			.split("\n")
			.map((l) => l.trim())
			.find((l) => l.length > 0) ?? "";
	return line
		.replace(/<[@#&!:a-z0-9_]+>/gi, "")
		.replace(/https?:\/\/\S+/g, "")
		.replace(/[*_~`>|#]+/g, "")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, 140);
}

export async function fetchActivity(ownerId: string): Promise<Omit<DiscordActivity, "invite">> {
	if (!botConfigured()) throw new Error("bot not configured");
	const gid = guildId();
	const channels = (await call<Channel[]>(`/guilds/${gid}/channels`)).filter(
		(c) => c.type === 0 || c.type === 5,
	);
	const watched = channels.filter((c) => CHANNELS.includes(c.name));
	const reads = await Promise.allSettled(
		channels.slice(0, 10).map(async (c) => ({
			channel: c,
			messages: await call<Message[]>(`/channels/${c.id}/messages?limit=${PER_CHANNEL}`),
		})),
	);

	const perDay = new Map<string, number>();
	const latest: DiscordPost[] = [];
	for (const r of reads) {
		if (r.status !== "fulfilled") continue;
		const { channel, messages } = r.value;
		for (const m of messages) {
			const day = m.timestamp.slice(0, 10);
			perDay.set(day, (perDay.get(day) ?? 0) + 1);
			// Only the owner's own posts in #projects and #blogs are shown on the
			// page; everyone else's messages are counted, never displayed.
			if (watched.includes(channel) && m.author.id === ownerId && !m.author.bot) {
				const text = preview(m.content);
				if (text) {
					latest.push({
						channel: `#${channel.name}`,
						text,
						at: m.timestamp,
						url: `https://discord.com/channels/${gid}/${channel.id}/${m.id}`,
					});
				}
			}
		}
	}
	latest.sort((a, b) => b.at.localeCompare(a.at));
	return {
		latest: latest.slice(0, LATEST_N),
		perDay: [...perDay.entries()]
			.map(([day, messages]) => ({ day, messages }))
			.sort((a, b) => a.day.localeCompare(b.day))
			.slice(-30),
	};
}

/** A permanent invite to #general (or the first text channel). */
export async function createInvite(): Promise<string> {
	if (!botConfigured()) throw new Error("bot not configured");
	const channels = (await call<Channel[]>(`/guilds/${guildId()}/channels`)).filter((c) => c.type === 0);
	const target = channels.find((c) => c.name === "general") ?? channels[0];
	if (!target) throw new Error("no text channel");
	const inv = await call<{ code: string }>(`/channels/${target.id}/invites`, {
		method: "POST",
		body: JSON.stringify({ max_age: 0, max_uses: 0, unique: false }),
		headers: { "x-audit-log-reason": "Community page: permanent invite stopped working" },
	});
	if (!/^[A-Za-z0-9-]+$/.test(inv.code)) throw new Error("odd invite code");
	return `https://discord.gg/${inv.code}`;
}
