import { Suspense } from "react";
import { AuthCanvas } from "@/components/auth/auth-canvas";
import { SignUpForm } from "@/components/auth/sign-up-form";

export default function SignUpPage() {
  return (
    <AuthCanvas titleKey="auth.signUp" leadKey="auth.signUpLead">
      <Suspense>
        <SignUpForm />
      </Suspense>
    </AuthCanvas>
  );
}
