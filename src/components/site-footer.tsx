import Link from "next/link";
import Image from "next/image";
import { Brand } from "./brand";
import { Newsletter } from "./newsletter";
import { BusinessContact } from "./business-contact";
function PrinterArt() {
  return (
    <figure className="footer-art">
      <Image
        className="footer-printer-image"
        src="/images/f2-labs-printer.png"
        alt="The Bambu Lab A1 3D printer used at F2 Labs"
        width={1024}
        height={1536}
        sizes="(max-width: 600px) 96px, 340px"
      />
      <figcaption><span>At the F2 Labs workbench</span><span>Our Bambu Lab A1</span></figcaption>
    </figure>
  );
}
export function SiteFooter() {
  return <><Newsletter/><footer className="site-footer"><div className="wrap editorial footer-main"><div className="footer-column"><div className="footer-group"><h2>Objects with intention.</h2><p className="footer-description">Thoughtful forms for your desk, your downtime, and everything in between.</p></div><div className="footer-group"><h2>A little help</h2><nav aria-label="Help"><Link prefetch={false} href="/account/orders">Track your order</Link><Link prefetch={false} href="/policies/shipping">Shipping information</Link><Link prefetch={false} href="/faq">FAQs</Link><Link prefetch={false} href="/bulk-order">Corporate gifting</Link><Link prefetch={false} href="/contact">Contact us</Link></nav></div></div><PrinterArt/><div className="footer-column"><div className="footer-group"><h2>Let’s make something.</h2><Link prefetch={false} className="text-link" href="/contact?topic=custom-print">Start a conversation ↗</Link><BusinessContact compact/></div><div className="footer-group"><h2>Explore F2 Labs</h2><nav aria-label="Resources"><Link prefetch={false} href="/collections">Shop all</Link><Link prefetch={false} href="/about">About the studio</Link><Link prefetch={false} href="/contact?topic=custom-print">Custom 3D printing</Link><Link prefetch={false} href="/blog">From the workbench</Link><Link prefetch={false} href="#newsletter">Get exclusive access</Link></nav></div></div></div><div className="footer-brand"><Link prefetch={false} href="/" aria-label="F2 Labs home"><Brand/></Link></div><div className="footer-legal"><span>© 2026 F2 Labs. All rights reserved.</span><nav aria-label="Legal"><Link prefetch={false} href="/policies/security">Security</Link><Link prefetch={false} href="/policies/privacy">Privacy & cookies</Link><Link prefetch={false} href="/policies/terms">Terms of service</Link></nav></div></footer></>;
}
