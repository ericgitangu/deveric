import { LegalPage } from "../components/LegalPage";
import { pageMetadata } from "@/lib/seo";
import { termsOfService } from "./content";

export const metadata = pageMetadata({
	title: "Terms of service",
	description: "Terms for using developer.ericgitangu.com and the Deveric Engineering Discord bot.",
	path: "/terms",
});

export default function Terms() {
	return (
		<LegalPage {...termsOfService} />
	);
}
