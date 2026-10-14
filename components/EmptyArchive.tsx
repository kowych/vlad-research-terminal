
import I18nText from "@/components/I18nText";
type EmptyArchiveProps = { label: string; detail: string };
export default function EmptyArchive({ label, detail }: EmptyArchiveProps) { return <section className="border-y border-zinc-800 py-16 sm:py-20"><p className="font-mono text-xs tracking-[0.16em] text-zinc-500"><I18nText>{label}</I18nText></p><h2 className="mt-4 text-2xl font-medium tracking-tight"><I18nText>{"The archive is being prepared."}</I18nText></h2><p className="mt-3 max-w-xl text-sm leading-6 text-zinc-500"><I18nText>{detail}</I18nText></p></section>; }
