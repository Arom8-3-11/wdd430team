"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import Field from "@/components/ui/Field";
import { inputClass } from "@/components/ui/form-styles";
import { primaryButton } from "@/components/ui/button-styles";
import { ApiClientError, apiFetch } from "@/lib/client/api";
import { forgotPasswordSchema } from "@/lib/validations/auth";

export default function ForgotPasswordForm({
  available,
}: {
  available: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const parsed = forgotPasswordSchema.safeParse(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }

    setBusy(true);
    setFieldError(undefined);
    setError(null);

    try {
      await apiFetch("/api/auth/forgot-password", {
        method: "POST",
        json: parsed.data,
      });
      setSent(true);
    } catch (e) {
      setError(
        e instanceof ApiClientError
          ? e.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md px-6 py-10 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
        Forgot your password?
      </h1>
      <p className="mt-2 text-slate-600">
        Enter your email and we&apos;ll send you a link to choose a new one.
      </p>

      {!available ? (
        <p
          role="alert"
          className="mt-8 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
        >
          Password reset by email isn&apos;t available on this site yet. Please
          contact the site administrators.
        </p>
      ) : sent ? (
        <p
          role="status"
          className="mt-8 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          If an account exists for that email, a reset link is on its way. It
          expires in 1 hour.
        </p>
      ) : (
        <form
          noValidate
          onSubmit={onSubmit}
          aria-busy={busy}
          className="mt-8 space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
        >
          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
            >
              {error}
            </p>
          ) : null}
          <Field id="email" label="Email" error={fieldError}>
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
          <button
            type="submit"
            disabled={busy}
            className={`${primaryButton} w-full disabled:opacity-60`}
          >
            {busy ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-slate-700">
        <Link
          href="/login"
          className="font-semibold text-emerald-800 underline"
        >
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
