import type { Metadata } from "next";
import { Suspense } from "react";
import AuthForm from "@/components/auth/AuthForm";
import SocialButtons from "@/components/auth/SocialButtons";

export const metadata: Metadata = { title: "Sign in | StudyConnect" };

export default function LoginPage() {
  // useSearchParams (in AuthForm) needs a Suspense boundary.
  return (
    <Suspense>
      <AuthForm
        mode="login"
        social={
          <Suspense>
            <SocialButtons />
          </Suspense>
        }
      />
    </Suspense>
  );
}
