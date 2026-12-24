import { brand } from "@/lib/config";
import { Icon } from "./icon";
import styles from "./business-contact.module.css";

export function BusinessContact({ compact = false }: { compact?: boolean }) {
  return <address className={`${styles.contact} ${compact ? styles.compact : ""}`} aria-label={`Contact ${brand.ownerName}`}>
    <p className={styles.owner}>{brand.ownerName}</p>
    <div className={styles.links}>
      <a href={brand.phoneHref} aria-label={`Call ${brand.ownerName} on ${brand.phone}`}><Icon name="phone" size={18}/><span>{brand.phone}</span></a>
      <a href={brand.socialUrl} target="_blank" rel="noopener noreferrer" aria-label={`F2 Labs on Instagram, ${brand.socialHandle} (opens in a new tab)`}><Icon name="instagram" size={18}/><span>{brand.socialHandle}</span><span aria-hidden="true">↗</span></a>
    </div>
  </address>;
}
