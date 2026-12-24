import { ConnectedAccountNavigation } from "./account-navigation";
import styles from "./account-shell.module.css";

export function AccountShell({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.shell}>
      <header className={styles.heading}>
        <p className="kicker">F2 Labs / Account</p>
        <h1>Your account</h1>
      </header>
      <div className={styles.layout}>
        <aside className={styles.sidebar}><ConnectedAccountNavigation/></aside>
        <div className={styles.panel}>{children}</div>
      </div>
    </main>
  );
}
