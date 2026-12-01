import { fail, ok } from "@/lib/api-response";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { apiRoute, parseBody } from "@/lib/server/route";
import { createSession, sessionCookie } from "@/lib/server/session";
import { authenticate, toUserDTO } from "@/lib/server/services/users";
import { loginSchema } from "@/lib/validations/auth";

export const POST = apiRoute({ auth: false }, async ({ request }) => {
  const input = await parseBody(request, loginSchema);

  rateLimit(`login:${clientIp(request)}:${input.email}`, {
    limit: 10,
    windowMs: 15 * 60_000,
  });

  const user = await authenticate(input);

  if (!user) {
    return fail(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }

  const token = await createSession(user._id);

  return ok(toUserDTO(user), 200, {
    headers: { "Set-Cookie": sessionCookie(token) },
  });
});
