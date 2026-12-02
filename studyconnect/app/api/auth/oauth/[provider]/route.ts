import { appOrigin } from "@/lib/server/app-url";
import {
  authorizeUrl,
  isOAuthProvider,
  isProviderEnabled,
  newState,
  newVerifier,
} from "@/lib/server/oauth";
import { oauthCookie } from "@/lib/server/oauth-cookie";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { safeNextPath } from "@/lib/shared/paths";

type Context = { params: Promise<{ provider: string }> };

const back = (request: Request, error: string) =>
  Response.redirect(new URL(`/login?error=${error}`, request.url), 302);

/** Step 1: send the browser to GitHub/Google with a one-time state value. */
export async function GET(request: Request, { params }: Context) {
  const { provider } = await params;

  if (!isOAuthProvider(provider) || !isProviderEnabled(provider)) {
    return back(request, "oauth_unavailable");
  }

  try {
    rateLimit(`oauth:${clientIp(request)}`, {
      limit: 30,
      windowMs: 10 * 60_000,
    });

    const state = newState();
    const verifier = newVerifier();
    const next = safeNextPath(new URL(request.url).searchParams.get("next"));
    const redirectUri = `${appOrigin(request)}/api/auth/oauth/${provider}/callback`;

    return new Response(null, {
      status: 302,
      headers: {
        Location: authorizeUrl(provider, { redirectUri, state, verifier }),
        "Set-Cookie": oauthCookie({ provider, state, verifier, next }),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("OAuth start failed", error);
    return back(request, "oauth_failed");
  }
}
