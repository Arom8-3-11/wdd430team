"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";

const item =
  "inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export default function UserMenu() {
  const { auth, signOut } = useAuth();

  if (auth.status === "loading")
    return <span className="min-h-11 w-16" aria-hidden="true" />;

  if (auth.status === "anonymous") {
    return (
      <div className="flex items-center gap-1">
        <Link href="/login" className={item}>
          Sign in
        </Link>
        <Link href="/register" className={`${item} bg-white/15 font-semibold`}>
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
      <button type="button" onClick={() => void signOut()} className={item}>
        Sign out
      </button>
    </div>
  );
}
