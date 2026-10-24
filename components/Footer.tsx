
import I18nText from "@/components/I18nText";
import Link from "next/link";
const links = [
  { href: "/daily", label: "Daily" }, { href: "/macro", label: "Macro" },
  { href: "/journal", label: "Trading Journal" }, { href: "/research", label: "Research" }, { href: "/about", label: "About" },
];
export default function Footer() { return <footer className="border-t border-zinc-800"><div className="mx-auto grid max-w-7xl gap-8 px-6 py-10 font-mono text-xs lg:grid-cols-[1fr_auto] lg:px-8"><div><p className="tracking-[0.14em] text-zinc-300"><I18nText>{"MUKLANOVICH RESEARCH"}</I18nText></p><p className="mt-3 max-w-sm leading-5 text-zinc-600"><I18nText>{"Independent macro, markets and quantitative research."}</I18nText></p></div><div className="grid grid-cols-2 gap-x-12 gap-y-3 text-zinc-500">{links.map((link) => <Link key={link.href} href={link.href} className="hover:text-zinc-200"><I18nText>{link.label}</I18nText></Link>)}<span className="text-zinc-700"><I18nText>{"CONTACTS — SOON"}</I18nText></span></div></div></footer>; }
