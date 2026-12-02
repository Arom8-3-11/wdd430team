import { timingSafeEqual } from "node:crypto";
import { safeNextPath } from "@/lib/shared/paths";
import { appOrigin } from "@/lib/server/app-url";
import { ApiError } from "@/lib/server/errors";
import {
  fetchProfile,
  isOAuthProvider,
  isProviderEnabled,
} from "@/lib/server/oauth";
import { clearedOAuthCookie, readOAuthCookie } from "@/lib/server/oauth-cookie";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { signInWithProfile } from "@/lib/server/services/oauth";
import { createSession, sessionCookie } from "@/lib/server/session";

type Context = { params: Promise<{ provider: string }> };

const sameValue = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

function redirect(request: Request, path: string, cookies: string[]) {
  const headers = new Headers({
    Location: new URL(path, request.url).toString(),
    "Cache-Control": "no-store",
  });
  for (const cookie of cookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 302, headers });
}

/** Step 2: the provider sends the user back here with a one-time code. */
export async function GET(request: Request, { params }: Context) {
  const { provider } = await params;
  const fail = (error: string) =>
    redirect(request, `/login?error=${error}`, [clearedOAuthCookie()]);

  if (!isOAuthProvider(provider) || !isProviderEnabled(provider)) {
    return fail("oauth_unavailable");
  }

  try {
    rateLimit(`oauth:${clientIp(request)}`, {
      limit: 30,
      windowMs: 10 * 60_000,
    });

    const query = new URL(request.url).searchParams;
    const code = query.get("code");
    const state = query.get("state");
    const saved = readOAuthCookie(request);

    // The state we stored in the browser must match: this is the CSRF check.
    if (
      query.get("error") ||
      !code ||
      !state ||
      !saved ||
      saved.provider !== provider ||
      !sameValue(saved.state, state)
    ) {
      return fail("oauth_failed");
    }

    const profile = await fetchProfile(provider, {
      code,
      verifier: saved.verifier,
      redirectUri: `${appOrigin(request)}/api/auth/oauth/${provider}/callback`,
    });
    const user = await signInWithProfile(profile);
    const token = await createSession(user._id);

    return redirect(request, safeNextPath(saved.next), [
      sessionCookie(token),
      clearedOAuthCookie(),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.code === "EMAIL_NOT_VERIFIED") {
      return fail("oauth_email");
    }
    // Details stay in the server log; the user only sees a generic message.
    console.error("OAuth callback failed", error);
    return fail("oauth_failed");
  }
}
