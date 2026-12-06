import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import SkipLink from "@/components/SkipLink";
import LanguageProvider from '@/components/LanguageProvider';
import {cookies} from 'next/headers';
import {LANGUAGE_COOKIE,language} from '@/lib/i18n';
import {themeScript} from '@/lib/theme';
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Muklanovich Research", template: "%s — Muklanovich Research" },
  description: "Independent macroeconomic, market and quantitative research.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale=language((await cookies()).get(LANGUAGE_COOKIE)?.value);
  return (
    <html lang={locale} className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html: themeScript}} /></head>
      <body className="min-h-full bg-[#0a0a0a] text-zinc-100"><LanguageProvider initial={locale}><SkipLink /><Navbar /><main id="main">{children}</main><Footer /></LanguageProvider></body>
    </html>
  );
}
