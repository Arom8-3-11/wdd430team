import type { Metadata } from "next";
import { Suspense } from "react";
import AuthForm from "@/components/auth/AuthForm";
import SocialButtons from "@/components/auth/SocialButtons";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your StudyConnect account.",
  robots: { index: false, follow: false },
};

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
