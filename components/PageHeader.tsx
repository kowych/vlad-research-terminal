
import I18nText from "@/components/I18nText";
type PageHeaderProps = { number?: string; eyebrow?: string; title: string; description?: string; showDivider?: boolean };

export default function PageHeader({ number, eyebrow, title, description, showDivider = true }: PageHeaderProps) {
  return <header className={`${showDivider ? "border-b border-zinc-800" : ""} pb-10 sm:pb-14`}>
    {number && <p className="font-mono text-xs text-zinc-600"><I18nText>{number}</I18nText></p>}
    {eyebrow && <p className="mt-5 font-mono text-xs tracking-[0.18em] text-zinc-500"><I18nText>{eyebrow}</I18nText></p>}
    <h1 className={`${number||eyebrow?"mt-5 ":""}text-4xl font-medium tracking-tight sm:text-5xl`}><I18nText>{title}</I18nText></h1>
    {description && <p className="mt-5 max-w-2xl text-base leading-7 text-zinc-400"><I18nText>{description}</I18nText></p>}
  </header>;
}
