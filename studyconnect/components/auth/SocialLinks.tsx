"use client";

import { useSearchParams } from "next/navigation";
import { safeNextPath } from "@/lib/shared/paths";

type Provider = { id: string; label: string; enabled: boolean };

const base =
  "inline-flex min-h-11 w-full items-center justify-center gap-3 rounded-lg border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";

const ICONS: Record<string, string> = {
  github:
    "M12 2C6.48 2 2 6.58 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.1.68-.22.68-.49v-1.7c-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.06 1.53 1.06.89 1.56 2.34 1.11 2.9.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.3.1-2.72 0 0 .84-.28 2.75 1.05a9.4 9.4 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.42.2 2.46.1 2.72.64.72 1.03 1.64 1.03 2.76 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.9v2.81c0 .27.18.59.69.49A10.25 10.25 0 0 0 22 12.25C22 6.58 17.52 2 12 2Z",
  google:
    "M21.35 11.1H12v2.98h5.35c-.23 1.45-1.69 4.25-5.35 4.25a5.9 5.9 0 0 1 0-11.8c1.87 0 3.12.8 3.84 1.48l2.62-2.52C17.45 3.9 14.97 2.8 12 2.8a9.2 9.2 0 1 0 0 18.4c5.31 0 8.83-3.73 8.83-8.98 0-.6-.07-1.06-.15-1.12Z",
};

/** "Continue with GitHub / Google". Unconfigured providers are shown disabled. */
export default function SocialLinks({ providers }: { providers: Provider[] }) {
  const next = safeNextPath(useSearchParams().get("next"), "");
  const query = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <div className="space-y-3">
      {providers.map((p) => {
        const icon = (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5"
            fill="currentColor"
          >
            <path d={ICONS[p.id]} />
          </svg>
        );

        // A normal link (full navigation): the OAuth flow leaves the app.
        return p.enabled ? (
          <a
            key={p.id}
            href={`/api/auth/oauth/${p.id}${query}`}
            className={`${base} border-slate-300 bg-white text-slate-900 hover:bg-slate-50`}
          >
            {icon}
            Continue with {p.label}
          </a>
        ) : (
          <span
            key={p.id}
            role="link"
            aria-disabled="true"
            className={`${base} cursor-not-allowed border-slate-200 bg-slate-50 text-slate-600`}
          >
            {icon}
            Continue with {p.label}
            <span className="text-xs font-normal">(not set up yet)</span>
          </span>
        );
      })}
    </div>
  );
}
