import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Divider from "@/components/auth/Divider";
import RedirectIfSignedIn from "@/components/auth/RedirectIfSignedIn";
import SocialButtons from "@/components/auth/SocialButtons";
import { primaryButton, secondaryButton } from "@/components/ui/button-styles";

export const metadata: Metadata = {
  title: "Welcome | StudyConnect",
  description:
    "Sign in or create an account to manage assignments, join study groups and share materials.",
};

const points = [
  "Keep every assignment and deadline in one place",
  "Join or create study groups for your classes",
  "Share and find study materials from classmates",
];

export default function WelcomePage() {
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-10 px-6 py-10 sm:py-16 lg:grid-cols-2 lg:items-center">
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>

      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
          StudyConnect
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
          Study together, stay on track.
        </h1>
        <p className="mt-4 text-lg text-slate-700">
          A student platform for assignments, study groups and shared materials.
          Sign in to continue.
        </p>
        <ul className="mt-6 space-y-3 text-slate-800">
          {points.map((point) => (
            <li key={point} className="flex gap-3">
              <span aria-hidden="true" className="mt-1 text-emerald-700">
                ✓
              </span>
              {point}
            </li>
          ))}
        </ul>
      </div>

      <section
        aria-labelledby="welcome-heading"
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8"
      >
        <h2
          id="welcome-heading"
          className="text-xl font-semibold text-slate-950"
        >
          Get started
        </h2>

        <div className="mt-5 space-y-5">
          <Suspense
            fallback={
              <div
                className="h-[6.5rem]"
                role="status"
                aria-label="Loading sign-in options"
              />
            }
          >
            <SocialButtons />
          </Suspense>

          <Divider />

          <div className="space-y-3">
            <Link href="/login" className={`${primaryButton} w-full`}>
              Sign in with email
            </Link>
            <Link href="/register" className={`${secondaryButton} w-full`}>
              Create an account
            </Link>
          </div>

          <p className="text-center text-sm">
            <Link
              href="/forgot-password"
              className="font-semibold text-emerald-800 underline"
            >
              Forgot your password?
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
