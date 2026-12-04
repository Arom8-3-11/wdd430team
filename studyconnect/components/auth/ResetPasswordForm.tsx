"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import Field from "@/components/ui/Field";
import { inputClass } from "@/components/ui/form-styles";
import { primaryButton } from "@/components/ui/button-styles";
import { ApiClientError, apiFetch } from "@/lib/client/api";
import { newPasswordField } from "@/lib/validations/auth";

export default function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string>();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") ?? "");
    const confirm = String(data.get("confirm") ?? "");

    const parsed = newPasswordField.safeParse(password);
    if (!parsed.success) return setFieldError(parsed.error.issues[0]?.message);
    if (password !== confirm) return setFieldError("Passwords do not match.");

    setBusy(true);
    setFieldError(undefined);
    setError(null);

    try {
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        json: { token, password },
      });
      setDone(true);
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
        Choose a new password
      </h1>

      {done ? (
        <>
          <p
            role="status"
            className="mt-8 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
          >
            Your password was changed. You were signed out everywhere, so sign
            in again.
          </p>
          <Link href="/login" className={`${primaryButton} mt-6 w-full`}>
            Sign in
          </Link>
        </>
      ) : !token ? (
        <p
          role="alert"
          className="mt-8 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
        >
          This reset link is incomplete.{" "}
          <Link href="/forgot-password" className="underline">
            Request a new one
          </Link>
          .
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
              {error}{" "}
              <Link href="/forgot-password" className="underline">
                Request a new link
              </Link>
            </p>
          ) : null}
          <Field
            id="password"
            label="New password"
            error={fieldError}
            hint="At least 10 characters."
          >
            {(p) => (
              <input
                {...p}
                name="password"
                type="password"
                autoComplete="new-password"
                required
                className={inputClass}
              />
            )}
          </Field>
          <Field id="confirm" label="Confirm new password">
            {(p) => (
              <input
                {...p}
                name="confirm"
                type="password"
                autoComplete="new-password"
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
            {busy ? "Saving…" : "Change password"}
          </button>
        </form>
      )}
    </div>
  );
}
