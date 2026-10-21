
import I18nText from "@/components/I18nText";
import Link from "next/link";
import LiveClock from "./LiveClock";
import ThemeToggle from "./ThemeToggle";
import LanguageToggle from './LanguageToggle';

const links = [
  { href: "/daily", label: "Daily" }, { href: "/macro", label: "Macro" },
  { href: "/positions", label: "Positions" }, { href: "/research", label: "Research" }, { href: "/about", label: "About" },
];

export default function Navbar() {
  return (
    <nav className="sticky top-0 z-50 border-b border-zinc-800 bg-[#0a0a0a]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-6 py-4 lg:px-8">
        <Link href="/" className="shrink-0 font-mono text-xs tracking-[0.16em] sm:text-sm"><I18nText>{"MUKLANOVICH / RESEARCH"}</I18nText></Link>
        <div className="flex items-center gap-2 sm:gap-4"><div className="hidden gap-5 text-xs text-zinc-400 md:flex lg:gap-7 lg:text-sm">
          {links.map((link) => <Link key={link.href} href={link.href} className="transition-colors hover:text-zinc-100"><I18nText>{link.label}</I18nText></Link>)}
        </div>
        <LanguageToggle /><ThemeToggle /><LiveClock /></div>
      </div>
    </nav>
  );
}
