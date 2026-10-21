import { trackerSeries } from "../market/catalog";
import { calculateTracker } from "./calculations";
import type { RawBar } from "./types";
import type { buildSnapshot } from "./core";
export type TrackerSnapshot = ReturnType<typeof buildSnapshot>;
export type CalendarEvent = {date:string;time:string;currency:string;title:string;impact:string;past?:boolean;actual?:string;forecast?:string;previous?:string};
export type TrackerInput = {pairs:Record<string,RawBar[]>;pairAcquiredAt?:Record<string,string|null>;todayEvents?:CalendarEvent[];weekEvents?:CalendarEvent[];context?:{regime?:{usd?:string;risk?:string}}|null};
export type TrackerCard = {
 pair:string;instrumentId:string;seriesId:string;score:number;state:string;badge:string;verdict:string;atr14:number;isLive:boolean;pattern:string|null;
 metrics:{expansion:number;atrTrend:number;compression:number;momentum:number;ma20:number|null;ma20Dist:number|null;efficiency:number};
 closeBias:{sig:string;label:string}|null;biasStrip:{date:string;dow:string;sig:string;live:boolean}[];
 candleCount:number;closedCount:number;latest:{date:string;o:number;h:number;l:number;c:number;live:boolean};
};
export type TrackerAnalysis = {cards:TrackerCard[];order:string[];activeOrder:string[];strength:{ranking:{ccy:string;avg:number}[];total:number;rankMap:Record<string,{rank:number;avg:number}>};macroRead:{byCcy:Record<string,{ccy:string;bank:string;basis:string;lean:string;factShort:string;nextTxt:string}>}};
export function analyseTracker(input:TrackerInput, now:string):TrackerAnalysis {
 const result = calculateTracker(input, now) as unknown as TrackerAnalysis;
 return { ...result, cards: result.cards.map(card=>{const series=trackerSeries(card.pair);return {...card,instrumentId:series.instrumentId,seriesId:series.id};}) };
}
export function snapshotInput(snapshot:TrackerSnapshot):TrackerInput {
 const calendar=snapshot.feeds.find(feed=>feed.key==='calendar');
 const context=snapshot.feeds.find(feed=>feed.key==='context');
 // Stale feeds remain visible, but cannot supply today's catalysts or live regime.
 return {pairs:Object.fromEntries(snapshot.markets.map(m=>[m.instrument,m.bars])),pairAcquiredAt:{...Object.fromEntries(snapshot.markets.map(m=>[m.instrument,m.generatedAt])),DXY:snapshot.markets.filter(m=>trackerSeries('DXY').dependencies.includes(m.seriesId)).map(m=>m.generatedAt).sort((a,b)=>Date.parse(a??'')-Date.parse(b??'')).at(0)??null},
 todayEvents:calendar?.status==='fresh' ? calendar.data?.todayEvents as CalendarEvent[] || [] : [],
 weekEvents:calendar?.status==='fresh' ? calendar.data?.weekEvents as CalendarEvent[] || [] : [],
 context:context?.status==='fresh' ? context.data as TrackerInput['context'] : null};
}
