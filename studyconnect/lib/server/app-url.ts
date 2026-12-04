import { ConfigError, IS_PRODUCTION } from "@/lib/server/config";

/**
 * Public origin of the site, used for emailed reset links and OAuth redirect
 * URIs. In production it must NOT come from the request: a forged Host header
 * would otherwise let an attacker put their own domain in a victim's reset
 * email. Set `APP_URL` (Vercel's production URL is used as a fallback).
 */
export function appOrigin(request: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel}`;

  if (IS_PRODUCTION) {
    throw new ConfigError("APP_URL is not set.");
  }

  return new URL(request.url).origin;
}
