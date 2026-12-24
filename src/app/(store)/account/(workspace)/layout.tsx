import { AccountShell } from "@/components/account-shell";
import { readEnvironment } from "@/lib/environment";

export default function Layout({ children }: { children: React.ReactNode }) {
  return readEnvironment().mode === "connected" ? <AccountShell>{children}</AccountShell> : children;
}
