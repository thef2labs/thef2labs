"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="wrap section"><p className="kicker">F2 Labs</p><h1>Something needs a moment.</h1><p>We could not load this page. Your saved cart has not been changed.</p><button className="button" onClick={reset}>Try again</button></main>;
}
