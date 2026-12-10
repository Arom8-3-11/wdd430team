"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";

const item =
  "inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export default function UserMenu() {
  const { auth, signOut } = useAuth();
  const [error, setError] = useState<string | null>(null);

  if (auth.status === "loading")
    return <span className="min-h-11 w-16" aria-hidden="true" />;

  if (auth.status === "anonymous") {
    return (
      <div className="flex items-center gap-1">
        <Link href="/login" className={`${item} hover:bg-emerald-950`}>
          Sign in
        </Link>
        <Link
          href="/register"
          className={`${item} bg-emerald-950 font-semibold hover:bg-emerald-900`}
        >
          Sign up
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <span
        className="hidden max-w-32 truncate text-sm lg:inline"
        title={auth.user.email}
      >
        {auth.user.name}
      </span>
      <button
        type="button"
        onClick={() => {
          setError(null);
          void signOut().catch(() =>
            setError("Sign out failed. Please try again."),
          );
        }}
        className={`${item} hover:bg-emerald-950`}
      >
        Sign out
      </button>
      {error ? <span role="alert">{error}</span> : null}
    </div>
  );
}
