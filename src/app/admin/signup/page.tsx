import { AuthShell } from "@/components/admin/AuthShell";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { SignupForm } from "./SignupForm";

export const metadata = { title: "Request access" };

export default async function SignupPage() {
  const session = await auth();
  if ((session?.user as { role?: string } | undefined)?.role)
    redirect("/admin");
  return (
    <AuthShell
      title="Request access"
      lead="Confirm your email, then the owner approves your request before you can sign in."
    >
      <SignupForm />
      <p className="mt-6 text-sm text-muted">
        Already have access?{" "}
        <Link
          href="/admin/login"
          className="text-accent underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
