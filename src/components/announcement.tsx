"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { campaignKey, type PublicAnnouncement } from "@/lib/announcements";
import { useStore } from "./store-provider";
import { Icon } from "./icon";
import { Modal } from "./modal";
import styles from "./announcement.module.css";

export function Announcement({ initial }: { initial: PublicAnnouncement | null }) {
  const [announcement, setAnnouncement] = useState(initial), [hidden, setHidden] = useState("");
  const [popup, setPopup] = useState("");
  const seen = useRef(new Set<string>()), path = usePathname(), { overlay } = useStore();
  const browsing = !/^\/(?:account|checkout|cart)(?:\/|$)/.test(path);
  const key = announcement ? campaignKey(announcement) : "";
  useEffect(() => {
    if (!browsing) return;
    const controller = new AbortController();
    let running = false;
    async function refresh() {
      if (running || document.visibilityState === "hidden") return;
      running = true;
      try {
        const response = await fetch("/api/announcements", { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]) });
        if (response.ok) { const result = await response.json(); if (!controller.signal.aborted) setAnnouncement(result.announcement); }
      } catch { /* Optional announcements never block shopping. Retry next minute. */ }
      finally { running = false; }
    }
    void refresh();
    const timer = setInterval(() => void refresh(), 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => { controller.abort(); clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [browsing]);
  useEffect(() => {
    if (!announcement || !browsing) return;
    const { ends_at } = announcement;
    if (!ends_at) return;
    // Handles long campaigns without overflowing the browser timer limit.
    const check = () => { if (Date.parse(ends_at) <= Date.now()) setHidden(key); };
    const timer = setTimeout(check, Math.max(0, Math.min(Date.parse(ends_at) - Date.now(), 2147483647)));
    const interval = setInterval(check, 60000);
    return () => { clearTimeout(timer); clearInterval(interval); };
  }, [announcement, browsing, key]);
  useEffect(() => {
    if (!announcement || !browsing) return;
    const timer = setTimeout(() => {
      try { if (sessionStorage.getItem(key) === "dismissed") setHidden(key); } catch { /* In-memory dismissal still works. */ }
    }, 0);
    return () => clearTimeout(timer);
  }, [announcement, browsing, key]);
  useEffect(() => {
    if (!announcement || announcement.placement !== "popup" || !browsing || overlay || hidden === key || seen.current.has(key)) return;
    const timer = setTimeout(() => {
      if (document.visibilityState === "hidden" || document.querySelector("dialog[open]")) return;
      if (document.activeElement?.matches("input,textarea,select,[contenteditable=true]")) return;
      if (announcement.ends_at && Date.parse(announcement.ends_at) <= Date.now()) return;
      try { if (localStorage.getItem(key) === "seen") return; localStorage.setItem(key, "seen"); } catch { /* Once per mounted visit if storage is unavailable. */ }
      seen.current.add(key); setPopup(key);
    }, 5000);
    return () => clearTimeout(timer);
  }, [announcement, browsing, hidden, key, overlay]);
  function dismiss() {
    setHidden(key); setPopup("");
    try { sessionStorage.setItem(key, "dismissed"); } catch { /* Keep the in-memory choice. */ }
  }
  if (!announcement || !browsing || hidden === key) return null;
  if (announcement.placement === "popup") return <Modal open={popup === key && !overlay} close={dismiss} title="From F2 Labs" variant={styles.popup}>
    <div className={styles.popupBody}>
      {announcement.image_url && <Image className={styles.popupImage} src={announcement.image_url} alt={announcement.image_alt} width={640} height={420} unoptimized/>}
      <p className={styles.popupMessage}>{announcement.message}</p>
      {announcement.link_path && <Link className="button" href={announcement.link_path} onClick={dismiss}>{announcement.link_label}<Icon name="arrow" size={18}/></Link>}
      <button type="button" className={styles.later} onClick={dismiss}>Continue browsing</button>
    </div>
  </Modal>;
  return <aside className={styles.bar} aria-label="Store announcement">
    <div className={styles.inner}>
      {announcement.image_url ? <Image className={styles.thumbnail} src={announcement.image_url} alt={announcement.image_alt} width={36} height={36} unoptimized/> : <span className={styles.dot} aria-hidden="true"/>}
      <div className={styles.copy}><p>{announcement.message}</p>{announcement.link_path && <Link href={announcement.link_path}>{announcement.link_label}<span aria-hidden="true"> ↗</span></Link>}</div>
      <button type="button" className={styles.close} aria-label="Dismiss announcement" onClick={dismiss}><Icon name="close" size={17}/></button>
    </div>
  </aside>;
}
