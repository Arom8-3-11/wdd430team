import { ok } from "@/lib/api-response";
import { appOrigin } from "@/lib/server/app-url";
import { ApiError } from "@/lib/server/errors";
import { canSendResetEmails } from "@/lib/server/mail";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { apiRoute, parseBody } from "@/lib/server/route";
import { requestPasswordReset } from "@/lib/server/services/password-reset";
import { forgotPasswordSchema } from "@/lib/validations/auth";

export const POST = apiRoute({ auth: false }, async ({ request }) => {
  if (!canSendResetEmails()) {
    throw new ApiError(
      503,
      "EMAIL_UNAVAILABLE",
      "Password reset by email isn't available on this server yet.",
    );
  }

  const { email } = await parseBody(request, forgotPasswordSchema);

  rateLimit(`forgot:ip:${clientIp(request)}`, {
    limit: 10,
    windowMs: 15 * 60_000,
  });
  rateLimit(`forgot:email:${email}`, { limit: 3, windowMs: 60 * 60_000 });

  try {
    await requestPasswordReset(email, appOrigin(request));
  } catch (error) {
    // Same answer whether or not it worked, so failures can't reveal accounts.
    console.error("Password reset email failed", error);
  }

  return ok({ sent: true }, 202);
});
