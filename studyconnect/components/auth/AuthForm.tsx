"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { signIn } from "next-auth/react";
import { useAuth } from "@/components/auth/AuthProvider";
import Divider from "@/components/auth/Divider";
import Field from "@/components/ui/Field";
import { inputClass } from "@/components/ui/form-styles";
import { primaryButton } from "@/components/ui/button-styles";
import { ApiClientError, apiFetch, safeNextPath } from "@/lib/client/api";
import type { UserDTO } from "@/lib/shared/types";
import { loginSchema, registerSchema } from "@/lib/validations/auth";

type Mode = "login" | "register";

const OAUTH_ERRORS: Record<string, string> = {
  oauth_failed:
    "Social sign-in didn't work. Please try again or use your email.",
  oauth_unavailable: "That sign-in option isn't available yet.",
  oauth_email:
    "Your provider account has no verified email, so we can't sign you in with it.",
  CallbackRouteError:
    "Social sign-in didn't work. Please try again or use your email.",
  AccessDenied:
    "Social sign-in didn't work. Please try again or use your email.",
  OAuthCallbackError:
    "Social sign-in didn't work. Please try again or use your email.",
};

const COPY = {
  login: {
    title: "Sign in",
    description:
      "Welcome back. Sign in to see your assignments, groups and materials.",
    submit: "Sign in",
    busy: "Signing in…",
    alt: {
      text: "New to StudyConnect?",
      href: "/register",
      label: "Create an account",
    },
  },
  register: {
    title: "Create your account",
    description:
      "Track assignments, join study groups and share materials with classmates.",
    submit: "Create account",
    busy: "Creating account…",
    alt: { text: "Already have an account?", href: "/login", label: "Sign in" },
  },
} as const;

export default function AuthForm({
  mode,
  social,
}: {
  mode: Mode;
  /** "Continue with GitHub/Google" buttons, rendered by a server component. */
  social?: ReactNode;
}) {
  const copy = COPY[mode];
  const router = useRouter();
  const searchParams = useSearchParams();
  const { auth, setUser } = useAuth();
  const [fields, setFields] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(
    OAUTH_ERRORS[searchParams.get("error") ?? ""] ?? null,
  );
  const [busy, setBusy] = useState(false);

  // Already signed in (for example after pressing Back): skip the form.
  useEffect(() => {
    if (auth.status === "authenticated") {
      router.replace(safeNextPath(searchParams.get("next")));
    }
  }, [auth.status, router, searchParams]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return; // block double submits

    const values = Object.fromEntries(
      new FormData(event.currentTarget),
    ) as Record<string, string>;
    const parsed = (mode === "login" ? loginSchema : registerSchema).safeParse(
      values,
    );

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues)
        next[String(issue.path[0])] ??= issue.message;
      setFields(next);
      setFormError(null);
      return;
    }

    setBusy(true);
    setFields({});
    setFormError(null);

    let accountCreated = false;
    try {
      if (mode === "register") {
        await apiFetch<UserDTO>("/api/auth/register", {
          method: "POST",
          json: parsed.data,
        });
        accountCreated = true;
        await apiFetch("/api/auth/logout", { method: "POST" });
      }

      const result = await signIn("credentials", {
        email: parsed.data.email,
        password: parsed.data.password,
        redirect: false,
      });
      if (!result?.ok || result.error) {
        setFormError(
          mode === "register"
            ? "Your account was created, but sign-in failed. Please sign in."
            : result?.code === "rate_limited"
              ? "Too many attempts. Please wait a few minutes and try again."
              : result?.error === "CredentialsSignin"
                ? "Sign-in failed. Check your email and password and try again."
                : "Sign-in is temporarily unavailable. Please try again later.",
        );
        setBusy(false);
        return;
      }
      const { data } = await apiFetch<UserDTO>("/api/auth/me");
      setUser(data);
      router.replace(safeNextPath(searchParams.get("next")));
      router.refresh();
    } catch (error) {
      if (accountCreated) {
        setFormError(
          "Your account was created, but sign-in failed. Please sign in.",
        );
      } else if (error instanceof ApiClientError) {
        setFields(error.fields);
        setFormError(Object.keys(error.fields).length ? null : error.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md px-6 py-10 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
        {copy.title}
      </h1>
      <p className="mt-2 text-slate-600">{copy.description}</p>

      {social ? (
        <div className="mt-8 space-y-5">
          {social}
          <Divider>or use your email</Divider>
        </div>
      ) : null}

      <form
        noValidate
        onSubmit={onSubmit}
        aria-busy={busy}
        className={`${social ? "mt-5" : "mt-8"} space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6`}
      >
        {formError ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
          >
            {formError}
          </p>
        ) : null}

        {mode === "register" ? (
          <Field id="name" label="Full name" error={fields.name}>
            {(p) => (
              <input
                {...p}
                name="name"
                type="text"
                autoComplete="name"
                required
                className={inputClass}
              />
            )}
          </Field>
        ) : null}

        <Field id="email" label="Email" error={fields.email}>
          {(p) => (
            <input
              {...p}
              name="email"
              type="email"
              autoComplete="email"
              required
              className={inputClass}
            />
          )}
        </Field>

        <Field
          id="password"
          label="Password"
          error={fields.password}
          hint={mode === "register" ? "At least 10 characters." : undefined}
        >
          {(p) => (
            <input
              {...p}
              name="password"
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              className={inputClass}
            />
          )}
        </Field>

        {mode === "login" ? (
          <p className="-mt-2 text-right text-sm">
            <Link
              href="/forgot-password"
              className="font-semibold text-emerald-800 underline"
            >
              Forgot your password?
            </Link>
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className={`${primaryButton} w-full disabled:opacity-60`}
        >
          {busy ? copy.busy : copy.submit}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-700">
        {copy.alt.text}{" "}
        <Link
          href={copy.alt.href}
          className="font-semibold text-emerald-800 underline"
        >
          {copy.alt.label}
        </Link>
      </p>
    </div>
  );
}
