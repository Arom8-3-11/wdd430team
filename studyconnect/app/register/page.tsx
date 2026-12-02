import type { Metadata } from "next";
import { Suspense } from "react";
import AuthForm from "@/components/auth/AuthForm";
import SocialButtons from "@/components/auth/SocialButtons";

export const metadata: Metadata = { title: "Create account | StudyConnect" };

export default function RegisterPage() {
  return (
    <Suspense>
      <AuthForm
        mode="register"
        social={
          <Suspense>
            <SocialButtons />
          </Suspense>
        }
      />
    </Suspense>
  );
}
