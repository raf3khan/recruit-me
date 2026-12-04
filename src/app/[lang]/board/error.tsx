"use client";

import { useParams } from "next/navigation";

export default function BoardError({ reset }: { error: Error; reset: () => void }) {
  const ar = useParams<{ lang: string }>()?.lang !== "en";
  return (
    <main className="content" id="main">
      <div className="card empty">
        <h2>{ar ? "ما قدرنا نحمّل الوظائف" : "We couldn't load the jobs"}</h2>
        <p className="muted">{ar ? "صار خلل عندنا، مو منك." : "Something went wrong on our side."}</p>
        <button className="btn btn-ghost" onClick={() => reset()}>{ar ? "إعادة المحاولة" : "Try again"}</button>
      </div>
    </main>
  );
}
