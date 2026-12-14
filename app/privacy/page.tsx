import { LegalPage } from "../components/LegalPage";
import { pageMetadata } from "@/lib/seo";
import { privacyPolicy } from "./content";

export const metadata = pageMetadata({
	title: "Privacy policy",
	description:
		"What developer.ericgitangu.com and the Deveric Engineering Discord bot collect, why, and how long it is kept.",
	path: "/privacy",
});

export default function Privacy() {
	return (
		<LegalPage {...privacyPolicy} />
	);
}
