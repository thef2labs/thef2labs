import Link from "next/link";
import { articles } from "@/lib/articles";
import { WideImage } from "@/components/editorial";
export const metadata = { title: "From the workbench" };
export default function Page() { return <main className="wrap editorial section"><p className="kicker">The F2 Labs journal</p><h1>From the workbench.</h1><p className="lede">Notes on small details, thoughtful forms, and the things we choose to keep around.</p><div className="journal-grid section">{articles.map((a, i) => <article className="journal-card" key={a.slug}><Link href={`/blog/${a.slug}`}><WideImage src={i ? "/images/f2-labs-printer.png" : "/images/real-models/sculpture-stands-desk.jpg"} alt="From the F2 Labs workbench"/></Link><div style={{ paddingTop: 24 }}><time dateTime={a.publishedAt}>{a.dateLabel}</time><h2><Link href={`/blog/${a.slug}`}>{a.title}</Link></h2><p>{a.summary}</p><Link className="text-link" href={`/blog/${a.slug}`}>Read the story ↗</Link></div></article>)}</div></main>; }
