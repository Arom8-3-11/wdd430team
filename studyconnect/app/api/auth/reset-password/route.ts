import { ok } from "@/lib/api-response";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { apiRoute, parseBody } from "@/lib/server/route";
import { resetPassword } from "@/lib/server/services/password-reset";
import { resetPasswordSchema } from "@/lib/validations/auth";

export const POST = apiRoute({ auth: false }, async ({ request }) => {
  rateLimit(`reset:${clientIp(request)}`, { limit: 10, windowMs: 15 * 60_000 });

  const { token, password } = await parseBody(request, resetPasswordSchema);
  await resetPassword(token, password);

  return ok({ reset: true });
});
