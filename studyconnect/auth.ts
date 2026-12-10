import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { z } from "zod";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { IS_PRODUCTION } from "@/lib/server/config";
import { ApiError } from "@/lib/server/errors";
import { authenticate } from "@/lib/server/services/users";
import { signInWithProfile } from "@/lib/server/services/oauth";
import {
  createSession,
  destroySession,
  getUserFromSessionToken,
} from "@/lib/server/session";
import { SESSION_MAX_AGE_SECONDS } from "@/lib/shared/session-cookie";
import { loginSchema } from "@/lib/validations/auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
  }
  interface User {
    sessionToken?: string;
  }
}

class RateLimitedSignIn extends CredentialsSignin {
  code = "rate_limited";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  useSecureCookies: IS_PRODUCTION,
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE_SECONDS },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        try {
          rateLimit(`login:${clientIp(request)}:${parsed.data.email}`, {
            limit: 10,
            windowMs: 15 * 60_000,
          });
        } catch (error) {
          if (error instanceof ApiError && error.status === 429)
            throw new RateLimitedSignIn();
          throw error;
        }
        const user = await authenticate(parsed.data);
        if (!user) return null;

        return {
          id: user._id.toHexString(),
          name: user.name,
          email: user.email,
          sessionToken: await createSession(user._id),
        };
      },
    }),
    ...(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
      ? [
          GitHub({
            clientId: process.env.GITHUB_CLIENT_ID,
            clientSecret: process.env.GITHUB_CLIENT_SECRET,
            authorization: { params: { scope: "read:user user:email" } },
          }),
        ]
      : []),
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          Google({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
  ],
  callbacks: {
    async jwt({ token, user, account, profile }) {
      if (user?.sessionToken) token.sessionToken = user.sessionToken;
      if (
        account &&
        (account.provider === "github" || account.provider === "google")
      ) {
        let email: string;
        if (account.provider === "github") {
          if (!account.access_token)
            throw new Error("GitHub returned no access token.");
          const response = await fetch("https://api.github.com/user/emails", {
            headers: {
              Authorization: `Bearer ${account.access_token}`,
              Accept: "application/vnd.github+json",
              "User-Agent": "StudyConnect",
            },
            signal: AbortSignal.timeout(8000),
          });
          if (!response.ok) throw new Error("GitHub email lookup failed.");
          const emails = z
            .array(
              z.object({
                email: z.string().email(),
                primary: z.boolean(),
                verified: z.boolean(),
              }),
            )
            .parse(await response.json());
          const primary = emails.find((item) => item.primary && item.verified);
          if (!primary)
            throw new Error("GitHub account has no verified primary email.");
          email = primary.email;
        } else {
          const google = z
            .object({
              email: z.string().email(),
              email_verified: z.literal(true),
            })
            .parse(profile);
          email = google.email;
        }
        const linked = await signInWithProfile({
          provider: account.provider,
          subject: account.providerAccountId,
          email: email.trim().toLowerCase(),
          emailVerified: true,
          name: user?.name ?? "",
        });
        token.sessionToken = await createSession(linked._id);
      }
      if (typeof token.sessionToken !== "string") return null;
      const current = await getUserFromSessionToken(token.sessionToken);
      if (!current) return null;
      token.sub = current._id.toHexString();
      token.name = current.name;
      token.email = current.email;
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
  events: {
    async signOut(message) {
      if ("token" in message && typeof message.token?.sessionToken === "string")
        await destroySession(message.token.sessionToken);
    },
  },
});
