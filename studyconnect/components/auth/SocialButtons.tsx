import { connection } from "next/server";
import {
  enabledProviders,
  OAUTH_PROVIDERS,
  PROVIDER_LABELS,
} from "@/lib/server/oauth";
import SocialLinks from "./SocialLinks";

/**
 * Reads which providers are configured at request time (not build time), then
 * renders the buttons. Wrap in <Suspense>.
 */
export default async function SocialButtons() {
  await connection();
  const enabled = enabledProviders();

  return (
    <SocialLinks
      providers={OAUTH_PROVIDERS.map((id) => ({
        id,
        label: PROVIDER_LABELS[id],
        enabled: enabled[id],
      }))}
    />
  );
}
