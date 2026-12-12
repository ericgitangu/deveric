import { ImageResponse } from "next/og";
import { COMMUNITY_NAME } from "../data/community";
import { publishedPosts } from "../blog/posts";

// Share card for /community (WhatsApp/LinkedIn/X/Slack previews).
export const alt = `${COMMUNITY_NAME} — a Discord server for software engineers`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function CommunityOpengraphImage() {
	return new ImageResponse(
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				padding: "72px 80px",
				background:
					"linear-gradient(135deg, #09090b 0%, #18181b 50%, #3b3fbf 100%)",
				color: "#fafafa",
				fontFamily: "sans-serif",
			}}
		>
			<div style={{ fontSize: 28, color: "#c7cbff" }}>Discord community</div>
			<div style={{ display: "flex", flexDirection: "column" }}>
				<div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05 }}>
					{COMMUNITY_NAME}
				</div>
				<div
					style={{
						fontSize: 32,
						color: "#a1a1aa",
						marginTop: 24,
						lineHeight: 1.35,
					}}
				>
					{`Projects as they ship. ${publishedPosts.length} engineering write-ups and counting.`}
				</div>
			</div>
			<div style={{ fontSize: 26, color: "#71717a" }}>
				Hosted by Eric Gitangu · developer.ericgitangu.com/community
			</div>
		</div>,
		size,
	);
}
