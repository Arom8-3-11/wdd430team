import { ok } from "@/lib/api-response";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { apiRoute, parseBody } from "@/lib/server/route";
import { createSession, sessionCookie } from "@/lib/server/session";
import { registerUser, toUserDTO } from "@/lib/server/services/users";
import { registerSchema } from "@/lib/validations/auth";

export const POST = apiRoute({ auth: false }, async ({ request }) => {
  rateLimit(`register:${clientIp(request)}`, {
    limit: 10,
    windowMs: 60 * 60_000,
  });

  const input = await parseBody(request, registerSchema);
  const user = await registerUser(input);
  const token = await createSession(user._id);

  return ok(toUserDTO(user), 201, {
    headers: { "Set-Cookie": sessionCookie(token) },
  });
});
