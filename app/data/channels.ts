import { DISCORD_INVITE } from "./community";

// Single source of truth for Eric's public channels / social profiles.
// Consumed by the Contact page (app/contact/ContactChannels.tsx) and the
// global site Footer (app/components/Footer.tsx). Keeping one list means the
// crawlable rel="me" identity links stay consistent everywhere.
//
// Brand marks are self-hosted at /logos/brands/<brand>.svg and painted with
// currentColor through a CSS mask, so they theme per surface.

export type Channel = {
	brand: string;
	name: string;
	handle: string;
	href: string;
	brandColor?: string;
	/** Highlighted tile on the Contact page (primary call-to-action). */
	primary?: boolean;
	/** Surface this profile in the global site footer. Contact-only channels
	 *  (email, WhatsApp) are intentionally left out of the footer. */
	footer?: boolean;
	/** false for links that are not a profile of Eric (e.g. a community
	 *  invite), so they don't carry rel="me". Defaults to true. */
	relMe?: boolean;
};

export const channels: Channel[] = [
	{
		brand: "gmail",
		name: "Email",
		handle: "developer.ericgitangu@gmail.com",
		href: "mailto:developer.ericgitangu@gmail.com",
		brandColor: "#ea4335",
		primary: true,
	},
	{
		brand: "github",
		name: "GitHub",
		handle: "ericgitangu",
		href: "https://github.com/ericgitangu",
		brandColor: "#f0f6fc",
		footer: true,
	},
	{
		brand: "linkedin",
		name: "LinkedIn",
		handle: "in/ericgitangu",
		href: "https://www.linkedin.com/in/ericgitangu",
		brandColor: "#0a66c2",
		footer: true,
	},
	{
		brand: "x",
		name: "X",
		handle: "@dev_ericgitangu",
		href: "https://x.com/dev_ericgitangu",
		brandColor: "#e7e9ea",
		footer: true,
	},
	{
		brand: "devdotto",
		name: "dev.to",
		handle: "ericgitangu",
		href: "https://dev.to/ericgitangu",
		brandColor: "#ffffff",
		footer: true,
	},
	{
		brand: "hashnode",
		name: "Hashnode",
		handle: "@ericgitangu",
		href: "https://hashnode.com/@ericgitangu",
		brandColor: "#2962ff",
		footer: true,
	},
	{
		brand: "quora",
		name: "Quora",
		handle: "Eric-Gitangu-3",
		href: "https://www.quora.com/profile/Eric-Gitangu-3",
		brandColor: "#b92b27",
		footer: true,
	},
	{
		brand: "reddit",
		name: "Reddit",
		handle: "u/Dev_Eric_Gitangu",
		href: "https://www.reddit.com/user/Dev_Eric_Gitangu",
		brandColor: "#ff4500",
		footer: true,
	},
	{
		brand: "discord",
		name: "Discord",
		handle: "Deveric Engineering server",
		href: DISCORD_INVITE,
		brandColor: "#5865f2",
		footer: true,
		relMe: false,
	},
	{
		brand: "whatsapp",
		name: "WhatsApp",
		handle: "+1 978 710 9475",
		href: "https://wa.me/19787109475",
		brandColor: "#25d366",
	},
];
