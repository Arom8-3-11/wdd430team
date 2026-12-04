import { ok } from "@/lib/api-response";
import { apiRoute } from "@/lib/server/route";
import {
  clearedSessionCookie,
  destroySession,
  getSessionToken,
} from "@/lib/server/session";

export const POST = apiRoute({ auth: false }, async ({ request }) => {
  const token = getSessionToken(request);
  if (token) await destroySession(token);

  return ok({ loggedOut: true }, 200, {
    headers: { "Set-Cookie": clearedSessionCookie() },
  });
});
