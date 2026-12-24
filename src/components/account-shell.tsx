import { ConnectedAccountNavigation } from "./account-navigation";
import styles from "./account-shell.module.css";
import Link from "next/link";

export function AccountShell({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.shell}>
      <header className={styles.heading}>
        <p className="kicker">F2 Labs / Account</p>
        <h1>Your account</h1>
        <Link href="/collections" prefetch={true} className={styles.shopping}>Continue shopping <span aria-hidden="true">&rarr;</span></Link>
      </header>
      <div className={styles.layout}>
        <aside className={styles.sidebar}><ConnectedAccountNavigation/></aside>
        <div className={styles.panel}>{children}</div>
      </div>
    </main>
  );
}
