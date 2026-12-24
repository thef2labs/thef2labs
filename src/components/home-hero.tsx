"use client";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "./icon";
import styles from "./home-hero.module.css";

const slides = [
  { slug: "ripple-device-stand", name: "Ripple Device Stand", category: "lifestyle", image: "/images/real-models/ripple-device-stand-with-laptop.png", alt: "Red F2 Labs Ripple Device Stand holding a closed laptop upright", finish: "Shown in red", background: "#f4efe8", ink: "#141c19", muted: "#655e55", accent: "#c33f1d", line: "#91877b", media: "#e8dccc", button: "#141c19", buttonText: "#ffffff" },
  { slug: "curious-cat-figure", name: "Curious Cat Figure", category: "home", image: "/images/real-models/curious-cat-black.png", alt: "Black Curious Cat Figure with a curled tail and wide white eyes", finish: "Shown in black", background: "#eeeaf6", ink: "#211b2c", muted: "#655a73", accent: "#704499", line: "#9c8ba9", media: "#e6e0df", button: "#33233f", buttonText: "#ffffff" },
  { slug: "sculpture-controller-stand", name: "Sculpture Controller Stand", category: "gaming", image: "/images/real-models/sculpture-stand-front.jpg", alt: "White kneeling sculpture stand holding a game controller", finish: "Shown in white", background: "#172d2b", ink: "#faf5ed", muted: "#becbc6", accent: "#ffb184", line: "#879e95", media: "#101714", button: "#faf5ed", buttonText: "#172d2b" },
  { slug: "twist-table-lamp", name: "Twist Table Lamp", category: "home", image: "/images/real-models/twist-table-lamp.jpg", alt: "Illuminated Twist Table Lamp with an orange spiral shade and dark rounded base", finish: "Orange shade", background: "#3a211b", ink: "#fff3e6", muted: "#e1bfa6", accent: "#ffbd82", line: "#b38d75", media: "#38231d", button: "#fff3e6", buttonText: "#3a211b" },
  { slug: "fluted-glow-lamp", name: "Fluted Glow Lamp", category: "home", image: "/images/real-models/fluted-glow-lamp.jpg", alt: "Illuminated Fluted Glow Lamp with a rounded cream shade and dark cylindrical base", finish: "Cream shade", background: "#f3e3b8", ink: "#2f281c", muted: "#6e5b3e", accent: "#805629", line: "#95815b", media: "#e3d0a8", button: "#2f281c", buttonText: "#ffffff" },
];
function subscribeMotion(callback: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
const motionSnapshot = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const serverMotionSnapshot = () => true;

export function HomeHero({ connected }: { connected: boolean }) {
  const [current, setCurrent] = useState(0);
  const [rotation, setRotation] = useState<"auto" | "playing" | "paused">("auto");
  const [hovered, setHovered] = useState(false);
  const [inView, setInView] = useState(false);
  const reducedMotion = useSyncExternalStore(subscribeMotion, motionSnapshot, serverMotionSnapshot);
  const root = useRef<HTMLElement>(null);
  const slide = slides[current];
  const rotating = rotation === "playing" || (rotation === "auto" && !reducedMotion);
  const select = (index: number) => { setCurrent((index + slides.length) % slides.length); setRotation("paused"); };
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: .15 });
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!rotating || hovered || !inView) return;
    const timer = window.setInterval(() => { if (!document.hidden) setCurrent(index => (index + 1) % slides.length); }, 6000);
    return () => window.clearInterval(timer);
  }, [rotating, hovered, inView]);
  const theme = { "--hero-background": slide.background, "--hero-ink": slide.ink, "--hero-muted": slide.muted, "--hero-accent": slide.accent, "--hero-line": slide.line, "--hero-media": slide.media, "--hero-button": slide.button, "--hero-button-text": slide.buttonText } as CSSProperties;
  return <section ref={root} className={styles.hero} style={theme} aria-labelledby="hero-title" aria-roledescription="carousel" data-home-hero data-hero-product={slide.slug} onPointerEnter={event => setHovered(event.pointerType === "mouse")} onPointerLeave={() => setHovered(false)} onFocusCapture={event => { if (!(event.target as HTMLElement).closest("[data-rotation-toggle]")) setRotation("paused"); }}>
    <div className={`wrap ${styles.inner}`}>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>F2 Labs / Objects with character</p>
        <h1 id="hero-title">MAKE SPACE.<span>MAKE IT YOURS.</span></h1>
        <p className={styles.description}>Useful shapes. Playful details.<br/>A little more you, in the everyday.</p>
      </div>
      <figure className={styles.feature}>
        <div className={styles.media}>{slides.map((item, index) => <div key={item.slug} className={`${styles.slide} ${index === current ? styles.active : ""}`} aria-hidden={index !== current}><Image src={item.image} alt={item.alt} fill sizes="(max-width:479px) 90vw,(max-width:767px) 420px,(max-width:1300px) 46vw,600px" preload={index === 0} loading={index === 0 ? undefined : "eager"}/></div>)}<div className={styles.navigation} role="group" aria-label="Slideshow navigation"><button type="button" className={styles.previous} aria-label="Previous featured product" onClick={() => select(current - 1)}><Icon name="arrow" size={17}/></button><button type="button" aria-label="Next featured product" onClick={() => select(current + 1)}><Icon name="arrow" size={17}/></button></div></div>
        <figcaption className={styles.caption} aria-live={rotating ? "off" : "polite"} aria-atomic="true"><div><span>In focus · {current + 1} / {slides.length}</span><Link href={connected ? `/products/${slide.slug}` : `/collections/${slide.category}`}>{slide.name} <Icon name="arrow" size={17}/></Link></div><span className={styles.finish}>{slide.finish}</span></figcaption>
      </figure>
      <div className={styles.shopping}>
        <div className={styles.actions}>
          <Link className={styles.primary} href="/collections">Explore the collection <Icon name="arrow" size={18}/></Link>
          <Link className={styles.secondary} href="/contact?topic=custom-print">Custom prints <span aria-hidden="true">↗</span></Link>
        </div>
        <div className={styles.controls}>
          <div className={styles.dots} role="group" aria-label="Featured products">{slides.map((item, index) => <button type="button" key={item.slug} aria-label={`Show ${item.name}`} aria-pressed={index === current} onClick={() => select(index)}><span/></button>)}</div>
          <button type="button" data-rotation-toggle aria-label={rotating ? "Pause slideshow" : "Play slideshow"} onClick={() => setRotation(rotating ? "paused" : "playing")}><Icon name={rotating ? "pause" : "play"} size={17}/></button>
        </div>
      </div>
    </div>
  </section>;
}
