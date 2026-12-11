import { AuthShell } from "@/components/admin/AuthShell";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { OAuthButtons } from "@/components/admin/OAuthButtons";
import { openSignup } from "@/lib/rbac";
import { SignupForm } from "./SignupForm";

export const metadata = { title: "Sign up" };

export default async function SignupPage() {
  const session = await auth();
  if ((session?.user as { role?: string } | undefined)?.role)
    redirect("/admin");
  const open = openSignup();
  return (
    <AuthShell
      title={open ? "Create your Rifaq.ai account" : "Request access"}
      lead={open ? "Continue with an account you already have, or sign up with your email and confirm it by a link." : "Confirm your email, then the owner approves your request before you can sign in."}
    >
      {open && (
        <>
          <OAuthButtons next="/ai" />
          <div className="mt-6 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}
      <SignupForm open={open} />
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
