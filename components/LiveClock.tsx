"use client";
import I18nText from "@/components/I18nText";


import { useEffect, useState } from "react";
import {useLanguage} from './LanguageProvider';

const timeZone = "Europe/Warsaw";

export default function LiveClock() {
 const {t}=useLanguage();
  const {locale}=useLanguage();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const updateClock = () => setNow(new Date());
    updateClock();

    const timer = setInterval(() => {
      updateClock();
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  if (!now) {
    return (
      <div className="hidden sm:block text-right font-mono text-xs tracking-wider text-zinc-400" aria-label={t("Local time loading")}>
        <div><I18nText>{"—"}</I18nText></div>
        <div className="text-zinc-600"><I18nText>{"—"}</I18nText></div>
      </div>
    );
  }

  const date = now.toLocaleDateString(locale==='ru'?'ru-RU':"en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone,
  });

  const time = now.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone,
  });
  const zone = new Intl.DateTimeFormat("en-GB", { timeZone, timeZoneName: "short" })
    .formatToParts(now)
    .find((part) => part.type === "timeZoneName")?.value ?? "CET";

  return (
    <div className="hidden sm:block text-right font-mono text-xs tracking-wider text-zinc-400">
      <div><I18nText>{date}</I18nText></div>
      <div className="text-zinc-600"><I18nText>{time}</I18nText> <I18nText>{zone}</I18nText></div>
    </div>
  );
}
