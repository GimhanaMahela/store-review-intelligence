import { AuthForm } from "@/components/AuthForm";
import { googleEnabled } from "@/lib/auth";

export default function SignIn() {
  return <AuthForm mode="sign-in" google={googleEnabled} />;
}
