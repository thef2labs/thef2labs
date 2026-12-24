"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "./icon";
export function Modal({ open, close, title, variant, children }: { open: boolean; close: () => void; title: string; variant: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const opener = document.activeElement as HTMLElement | null;
    const previous = document.body.style.overflow;
    dialog.showModal(); document.body.style.overflow = "hidden";
    const field = dialog.querySelector<HTMLInputElement>("input:not([type=hidden])");
    if (field) field.focus();
    else if (variant === "drawer") dialog.querySelector<HTMLElement>(".modal-header h2")?.focus();
    return () => { dialog.close(); document.body.style.overflow = previous; opener?.focus(); };
  }, [open, variant]);
  return <dialog ref={ref} className={`modal ${variant}`} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); close(); }} onKeyDown={event => { if (event.key !== "Tab") return; const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')).filter(el => el.getClientRects().length > 0); const first = controls[0]; const last = controls[controls.length - 1]; if (event.shiftKey && (document.activeElement === first || document.activeElement === event.currentTarget.querySelector(".modal-header h2"))) { event.preventDefault(); last?.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); } }} onClick={event => { if (event.target === ref.current) { const box = ref.current.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close(); } }}>
    <div className="modal-header"><h2 id={titleId} tabIndex={variant === "drawer" ? -1 : undefined}>{title}</h2><button className="icon-button" onClick={close} aria-label={`Close ${title.toLowerCase()}`}><Icon name="close"/></button></div>
    <div className="modal-content">{children}</div>
  </dialog>;
}
