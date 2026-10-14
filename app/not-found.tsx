
import I18nText from "@/components/I18nText";
import Link from "next/link";

export default function NotFound() {
  return (
    <section className="page-shell">
      <p className="font-mono text-xs tracking-[0.18em] text-zinc-500"><I18nText>{"404 · NOT FOUND"}</I18nText></p>
      <h1 className="mt-5 text-4xl font-medium tracking-tight sm:text-5xl"><I18nText>{"This page does not exist."}</I18nText></h1>
      <p className="mt-5 max-w-xl text-base leading-7 text-zinc-400"><I18nText>{"The requested research entry or country desk is unavailable."}</I18nText></p>
      <Link href="/" className="terminal-link mt-8"><I18nText>{"RETURN HOME →"}</I18nText></Link>
    </section>
  );
}
