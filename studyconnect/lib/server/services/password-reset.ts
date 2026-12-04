import { createHash, randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { collections } from "@/lib/server/db";
import { ApiError } from "@/lib/server/errors";
import { sendMail } from "@/lib/server/mail";
import { hashPassword } from "@/lib/server/password";

export const RESET_TOKEN_TTL_MS = 60 * 60_000; // 1 hour

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/**
 * Creates a single-use reset link and emails it. Unknown emails do nothing,
 * so the endpoint cannot be used to discover who has an account.
 */
export async function requestPasswordReset(email: string, origin: string) {
  const { users, passwordResets } = await collections();
  const user = await users.findOne({ emailKey: email });
  if (!user) return;

  const token = randomBytes(32).toString("base64url");
  const now = new Date();

  // Only the newest link works.
  await passwordResets.deleteMany({ userId: user._id });
  await passwordResets.insertOne({
    _id: new ObjectId(),
    tokenHash: hashToken(token),
    userId: user._id,
    createdAt: now,
    expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
  });

  await sendMail({
    to: user.email,
    subject: "Reset your StudyConnect password",
    text: [
      `Hi ${user.name},`,
      "",
      "Use this link to choose a new password. It works once and expires in 1 hour:",
      `${origin}/reset-password?token=${token}`,
      "",
      "If you didn't ask for this, you can ignore this email.",
    ].join("\n"),
  });
}

/** Sets the new password, burns the token and signs out every session. */
export async function resetPassword(token: string, password: string) {
  const { users, passwordResets, sessions } = await collections();

  // findOneAndDelete makes the token single-use even with parallel requests.
  const reset = await passwordResets.findOneAndDelete({
    tokenHash: hashToken(token),
  });

  if (!reset || reset.expiresAt.getTime() <= Date.now()) {
    throw new ApiError(
      400,
      "INVALID_TOKEN",
      "This reset link is invalid or has expired. Request a new one.",
    );
  }

  await users.updateOne(
    { _id: reset.userId },
    { $set: { passwordHash: await hashPassword(password) } },
  );
  await sessions.deleteMany({ userId: reset.userId });
  await passwordResets.deleteMany({ userId: reset.userId });
}
