"use client";
import I18nText from "@/components/I18nText";


import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="page-shell">
      <p className="font-mono text-xs tracking-[0.18em] text-zinc-500"><I18nText>{"UNEXPECTED ERROR"}</I18nText></p>
      <h1 className="mt-5 text-4xl font-medium tracking-tight sm:text-5xl"><I18nText>{"The desk could not be loaded."}</I18nText></h1>
      <p className="mt-5 max-w-xl text-base leading-7 text-zinc-400"><I18nText>{"No research data was changed. You can safely try the request again."}</I18nText></p>
      <button type="button" onClick={reset} className="terminal-link mt-8"><I18nText>{"TRY AGAIN →"}</I18nText></button>
    </section>
  );
}
