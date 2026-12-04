import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";
import { canSendResetEmails } from "@/lib/server/mail";

export const metadata: Metadata = { title: "Forgot password | StudyConnect" };

async function Form() {
  await connection(); // read the mail settings per request, not at build time
  return <ForgotPasswordForm available={canSendResetEmails()} />;
}

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <Form />
    </Suspense>
  );
}
