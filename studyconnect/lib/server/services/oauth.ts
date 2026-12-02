import { ObjectId } from "mongodb";
import { collections, type UserDoc } from "@/lib/server/db";
import { ApiError, isDuplicateKeyError } from "@/lib/server/errors";
import type { OAuthProfile } from "@/lib/server/oauth";

/** Display names must satisfy the same 2-60 rule as registration. */
function displayName(profile: OAuthProfile): string {
  const base = profile.name.trim() || profile.email.split("@")[0] || "Student";
  const clipped = base.slice(0, 60).trim();
  return clipped.length >= 2 ? clipped : `${clipped}_`.padEnd(2, "_");
}

/**
 * Finds or creates the account for a verified social login:
 *  1. already linked to this provider id -> that user;
 *  2. same *verified* email as an existing account -> link it;
 *  3. otherwise create a student account without a password.
 * An unverified email is never trusted, so nobody can take over an account
 * by registering someone else's address at a provider.
 */
export async function signInWithProfile(
  profile: OAuthProfile,
): Promise<UserDoc> {
  if (!profile.emailVerified) {
    throw new ApiError(400, "EMAIL_NOT_VERIFIED", "Your email isn't verified.");
  }

  const { users } = await collections();
  const field = `oauth.${profile.provider}` as const;

  const linked = await users.findOne({ [field]: profile.subject });
  if (linked) return linked;

  const byEmail = await users.findOneAndUpdate(
    { emailKey: profile.email },
    { $set: { [field]: profile.subject } },
    { returnDocument: "after" },
  );
  if (byEmail) return byEmail;

  const user: UserDoc = {
    _id: new ObjectId(),
    name: displayName(profile),
    email: profile.email,
    emailKey: profile.email,
    passwordHash: null,
    oauth: { [profile.provider]: profile.subject },
    role: "student",
    createdAt: new Date(),
  };

  try {
    await users.insertOne(user);
    return user;
  } catch (error) {
    // Two first-time logins racing: use the account the other one created.
    if (!isDuplicateKeyError(error)) throw error;
    const existing = await users.findOne({ emailKey: profile.email });
    if (!existing) throw error;
    return existing;
  }
}
