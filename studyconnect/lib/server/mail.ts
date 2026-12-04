import { IS_PRODUCTION } from "@/lib/server/config";
import { ApiError } from "@/lib/server/errors";

type Mail = { to: string; subject: string; text: string };

const resendConfig = () => {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  return apiKey && from ? { apiKey, from } : null;
};

export const isMailConfigured = () => resendConfig() !== null;

/**
 * Whether password-reset emails can be delivered. In development the message
 * is printed to the server console instead, so the flow can be tried without
 * an email provider. In production a provider is required.
 */
export const canSendResetEmails = () => isMailConfigured() || !IS_PRODUCTION;

export async function sendMail(mail: Mail): Promise<void> {
  const config = resendConfig();

  if (!config) {
    if (IS_PRODUCTION) {
      throw new ApiError(
        503,
        "EMAIL_UNAVAILABLE",
        "Email is not configured on this server.",
      );
    }
    console.info(
      `\n[dev mail] To: ${mail.to}\n${mail.subject}\n${mail.text}\n`,
    );
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: config.from,
      to: [mail.to],
      subject: mail.subject,
      text: mail.text,
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`Email provider responded ${response.status}`);
  }
}
