export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    search: <><circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 4.5 4.5"/></>,
    user: <><circle cx="12" cy="7" r="3.3"/><path d="M4.5 21c0-8 15-8 15 0Z"/></>,
    bag: <><rect x="4" y="7" width="16" height="14" rx="2"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></>,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6"/>,
    close: <path d="m6 6 12 12M6 18 18 6"/>,
    plus: <path d="M12 5v14M5 12h14"/>,
    pause: <path d="M9 5v14M15 5v14"/>,
    menu: <path d="M3 6h18M3 12h18M3 18h18"/>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 6 8 6 8-6"/></>,
    phone: <path d="M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a15 15 0 0 1-7-7l2-2-2-5Z"/>,
    instagram: <><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".7" fill="currentColor" stroke="none"/></>,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></>,
    box: <><path d="m3 7 9-5 9 5-9 5-9-5Zm0 0v10l9 5 9-5V7M12 12v10M7 4.8l10 5.5"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 6v6h5"/></>,
    print: <><path d="M3 3h18M5 3v18h14V3M9 3v5h6V3M12 8v5m-3 0h6l3 5H6l3-5Z"/></>,
    support: <><path d="M4 13v-2a8 8 0 0 1 16 0v2M20 17v2l-5 2"/><rect x="2" y="11" width="5" height="8" rx="2"/><rect x="17" y="11" width="5" height="8" rx="2"/></>,
    layers: <><path d="m2 8 10-6 10 6-10 6L2 8Zm0 5 10 6 10-6M2 18l10 6 10-6"/></>,
    check: <path d="m5 12 4 4L20 5"/>,
    pin: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    logout: <><path d="M9 4H4v16h5M14 8l4 4-4 4M8 12h10"/></>,
    play: <path d="m8 4 13 8-13 8V4Z"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] ?? paths.layers}</svg>;
}
