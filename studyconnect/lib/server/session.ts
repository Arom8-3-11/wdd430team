import { createHash, randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { getToken } from "next-auth/jwt";
import { collections, type UserDoc } from "@/lib/server/db";
import { ConfigError, IS_PRODUCTION } from "@/lib/server/config";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/shared/session-cookie";

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export async function createSession(userId: ObjectId) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const { sessions } = await collections();

  // Housekeeping: drop this user's expired sessions.
  await sessions.deleteMany({ userId, expiresAt: { $lte: now } });

  await sessions.insertOne({
    _id: new ObjectId(),
    tokenHash: hashToken(token),
    userId,
    createdAt: now,
    expiresAt: new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000),
  });

  return token;
}

export async function destroySession(token: string) {
  const { sessions } = await collections();
  await sessions.deleteOne({ tokenHash: hashToken(token) });
}

function readCookie(request: Request, name: string) {
  const header = request.headers.get("cookie");
  if (!header) return null;

  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) {
      return part.slice(index + 1).trim() || null;
    }
  }

  return null;
}

export function getSessionToken(request: Request) {
  return readCookie(request, SESSION_COOKIE_NAME);
}

export async function getUserFromSessionToken(token: string | null) {
  if (!token || token.length > 200) return null;

  const { sessions, users } = await collections();
  const session = await sessions.findOne({ tokenHash: hashToken(token) });

  // The TTL index removes expired rows only periodically, so check here too.
  if (!session || session.expiresAt.getTime() <= Date.now()) return null;

  return users.findOne({ _id: session.userId });
}

const authJsCookieName = IS_PRODUCTION
  ? "__Secure-authjs.session-token"
  : "authjs.session-token";

function hasAuthJsSessionCookie(request: Request) {
  const cookie = request.headers.get("cookie") ?? "";
  return cookie.split(";").some((part) => {
    const name = part.split("=")[0].trim();
    return (
      name === authJsCookieName ||
      new RegExp(`^${authJsCookieName.replace(/\./g, "\\.")}\\.\\d+$`).test(
        name,
      )
    );
  });
}

export async function getAuthJsSessionToken(request: Request) {
  if (!hasAuthJsSessionCookie(request)) return null;
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) throw new ConfigError("AUTH_SECRET is not set.");
  const jwt = await getToken({
    req: request,
    secret,
    cookieName: authJsCookieName,
    salt: authJsCookieName,
  });
  return typeof jwt?.sessionToken === "string" ? jwt.sessionToken : null;
}

/** Resolves the signed-in user, or null for a missing/expired/unknown session. */
export async function getUserFromRequest(
  request: Request,
): Promise<UserDoc | null> {
  if (hasAuthJsSessionCookie(request))
    return getUserFromSessionToken(await getAuthJsSessionToken(request));
  return getUserFromSessionToken(getSessionToken(request));
}

export function sessionCookie(token: string) {
  return [
    `${SESSION_COOKIE_NAME}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
    ...(IS_PRODUCTION ? ["Secure"] : []),
  ].join("; ");
}

export function clearedSessionCookie() {
  return [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
    ...(IS_PRODUCTION ? ["Secure"] : []),
  ].join("; ");
}
