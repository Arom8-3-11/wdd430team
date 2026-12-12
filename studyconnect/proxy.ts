import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/shared/session-cookie";

/**
 * Optimistic page guard: sends visitors without a session cookie to the login
 * page before the page loads. It only checks that a cookie exists, so it is a
 * convenience, not security. Every API route verifies the session on the
 * server, which is where data is actually protected. (Login and register are
 * deliberately not redirected here: a stale cookie would cause a loop.)
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession =
    request.cookies.has(SESSION_COOKIE_NAME) ||
    request.cookies
      .getAll()
      .some(({ name }) =>
        /^(?:__Secure-)?authjs\.session-token(?:\.\d+)?$/.test(name),
      );

  // The entry page for visitors without a session is the welcome/sign-in page.
  if (!hasSession && pathname === "/") {
    return NextResponse.redirect(new URL("/welcome", request.url));
  }

  if (!hasSession) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/assignments/:path*",
    "/groups/:path*",
    "/materials/:path*",
  ],
};
