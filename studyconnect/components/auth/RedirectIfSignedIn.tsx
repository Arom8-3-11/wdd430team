"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth/AuthProvider";

/** Sends a visitor who already has a session straight to the app. */
export default function RedirectIfSignedIn({
  to = "/dashboard",
}: {
  to?: string;
}) {
  const { auth } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.status === "authenticated") router.replace(to);
  }, [auth.status, router, to]);

  return null;
}
