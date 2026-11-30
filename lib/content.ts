import type {AuthorVersion} from './journal/model';
export type ResearchPost = AuthorVersion & { slug: string; title: string; summary: string; category: string; publishedAt: string; status: "ACTIVE" | "UPDATED" | "CLOSED"; thesis: string; catalysts: string[]; invalidation: string; };
export type DailyNote = AuthorVersion & { slug: string; title: string; summary: string; publishedAt: string; tags: string[]; };
export type PositionFollowUp = { date: string; title: string; note: string; };
export type Position = {
  slug: string;
  instrumentId: string;
  openedAt: string;
  instrument: string;
  direction: "LONG" | "SHORT" | "TBC";
  horizon: string;
  risk: string;
  status: "ACTIVE" | "WATCHING" | "CLOSED";
  description: string;
  thesis: string;
  invalidation: string;
  dashboard?: { canvasSrc: string; width: number; height: number; label: string; };
  followUps: PositionFollowUp[];
};
// Add an entry to publish it locally. It automatically appears in its archive.
export const researchPosts: ResearchPost[] = [];
export const dailyNotes: DailyNote[] = [];
export const positions: Position[] = [
  {
    slug: "gold-17-sep-2026",
    instrumentId: "xau-usd",
    openedAt: "17 SEP 2026",
    instrument: "XAU / USD",
    direction: "TBC",
    horizon: "TBC",
    risk: "TBC",
    status: "ACTIVE",
    description: "DESCRIPTION TO BE ADDED.",
    thesis: "THESIS TO BE ADDED.",
    invalidation: "INVALIDATION TO BE DEFINED.",
    dashboard: {
      canvasSrc: "/trades/gold-2026-09-17/canvas.svg",
      width: 7051,
      height: 4988,
      label: "Gold trade canvas with context, four-hour, higher-timeframe and lower-timeframe charts",
    },
    followUps: [],
  },
];
