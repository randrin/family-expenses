import { Suspense } from "react";
import { AuthCanvas } from "@/components/auth/auth-canvas";
import { SignInForm } from "@/components/auth/sign-in-form";

export default function SignInPage() {
  return (
    <AuthCanvas titleKey="auth.signIn" leadKey="auth.signInLead">
      <Suspense>
        <SignInForm />
      </Suspense>
    </AuthCanvas>
  );
}
