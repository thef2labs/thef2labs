import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import "./account-entry.css";

export function AccountEntry({ children, verifying = false, method = "code" }: { children: ReactNode; verifying?: boolean; method?: "code" | "password" | "signup" | "reset" }) {
  return <main className="signin-page">
    <div className="wrap signin-wrap">
      <div className="signin-layout">
        <section className="signin-form-panel" aria-labelledby="signin-title">
          <div className="signin-content">
            <h1 id="signin-title">{verifying ? method === "signup" ? "Confirm your email." : "Check your inbox." : method === "password" ? "Welcome back." : method === "signup" ? "Create an account." : method === "reset" ? "Reset your password." : "Sign in with email."}</h1>
            {(verifying || method !== "password") && <p className="signin-intro">{verifying ? method === "reset" ? "If an account matches, enter the recovery code from your email." : method === "signup" ? "For a new account, enter the confirmation code from your email." : "Enter the six-digit code from your email." : method === "signup" ? "Confirm your email once to get started." : method === "reset" ? "Enter your email to receive a recovery code." : "We’ll send you a one-time sign-in code."}</p>}
            {children}
          </div>
          <p className="signin-privacy"><Link href="/policies/terms">Terms</Link><span aria-hidden="true"> · </span><Link href="/policies/privacy">Privacy</Link></p>
        </section>
        <aside className="signin-studio" aria-label="Inside the F2 Labs studio">
          <Image className="signin-studio-image" src="/images/f2-labs-printer.png" alt="The F2 Labs Bambu Lab A1 3D printer" fill sizes="(max-width: 850px) 50vw, 45vw" loading="eager"/>
          <div className="signin-studio-shade"/>
          <div className="signin-studio-copy"><h2>Made with<br/>intention.</h2></div>
        </aside>
      </div>
    </div>
  </main>;
}
