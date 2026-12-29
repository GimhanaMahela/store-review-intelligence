import { AuthForm } from "@/components/AuthForm";
import { googleEnabled } from "@/lib/auth";

export default function SignUp() {
  return <AuthForm mode="sign-up" google={googleEnabled} />;
}
