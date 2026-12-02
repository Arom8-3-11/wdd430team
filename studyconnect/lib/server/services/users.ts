import type { UserDTO } from "@/lib/shared/types";
import { ObjectId } from "mongodb";
import { collections, type UserDoc } from "@/lib/server/db";
import { conflict, isDuplicateKeyError } from "@/lib/server/errors";
import {
  hashPassword,
  verifyAgainstDummy,
  verifyPassword,
} from "@/lib/server/password";
import type { LoginInput, RegisterInput } from "@/lib/validations/auth";

export const toUserDTO = (user: UserDoc): UserDTO => ({
  id: user._id.toHexString(),
  name: user.name,
  email: user.email,
  role: user.role,
});

export async function registerUser(input: RegisterInput): Promise<UserDoc> {
  const { users } = await collections();
  const user: UserDoc = {
    _id: new ObjectId(),
    name: input.name,
    email: input.email,
    emailKey: input.email,
    passwordHash: await hashPassword(input.password),
    // Self-registration can never create an admin.
    role: "student",
    createdAt: new Date(),
  };

  try {
    await users.insertOne(user);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw conflict(
        "EMAIL_TAKEN",
        "An account with that email already exists.",
      );
    }
    throw error;
  }

  return user;
}

/** Returns the user, or null for any failure (same result for both causes). */
export async function authenticate(input: LoginInput): Promise<UserDoc | null> {
  const { users } = await collections();
  const user = await users.findOne({ emailKey: input.email });

  if (!user) {
    await verifyAgainstDummy(input.password);
    return null;
  }

  // Social-login accounts have no password until they use "Forgot password".
  if (!user.passwordHash) {
    await verifyAgainstDummy(input.password);
    return null;
  }

  return (await verifyPassword(input.password, user.passwordHash))
    ? user
    : null;
}

export async function updateProfile(userId: ObjectId, name: string) {
  const { users } = await collections();
  const updated = await users.findOneAndUpdate(
    { _id: userId },
    { $set: { name } },
    { returnDocument: "after" },
  );

  return updated;
}

/** Looks up display names for a set of user ids with one query. */
export async function namesById(ids: ObjectId[]) {
  const unique = [...new Map(ids.map((id) => [id.toHexString(), id])).values()];
  if (unique.length === 0) return new Map<string, string>();

  const { users } = await collections();
  const found = await users
    .find({ _id: { $in: unique } }, { projection: { name: 1 } })
    .toArray();

  return new Map(found.map((u) => [u._id.toHexString(), u.name]));
}
