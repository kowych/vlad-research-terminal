import type {TrackerSnapshot,TrackerAnalysis} from '../fx-tracker/analysis';
import type {NewsVersion,NewsReasons} from '../news/context';
import type {MacroVersion} from './macro-regime';
import type {CalendarReasons} from './calendar-reasons';
import type {CacheRecord} from '../fx-tracker/types';
import type {SharedCalendar} from '../calendar/service.server';
export const CONTEXT_RULE_VERSION='tracker-legacy-v1/context-v5';
export const CONTEXT_HORIZON='D1-technical';
export type InputReference={id:string;key:string;seriesId:string|null;availableAt:string;generatedAt:string;identityValid:boolean;seriesDefinition:unknown};
export type ContextVersion={id:string;asOf:string;publishedAt:string;horizon:string;ruleVersion:string};
export type AssessedTrackerSnapshot=TrackerSnapshot&{assessment:TrackerAnalysis;contextVersion:ContextVersion;calendarReasons:Record<string,CalendarReasons>;macroVersions?:MacroVersion[];newsVersion?:NewsVersion|null;newsReasons?:Record<string,NewsReasons>};
export type ContextManifest={schemaVersion:1;catalogVersion:string;horizon:string;ruleVersion:string;inputs:InputReference[];calendar:SharedCalendar;macroVersions?:MacroVersion[];newsVersion?:NewsVersion|null;newsReasons?:Record<string,NewsReasons>;limitations:string[]};
export type ContextPayload={snapshot:TrackerSnapshot;analysis:TrackerAnalysis;input:import('../fx-tracker/analysis').TrackerInput;calendarReasons?:Record<string,CalendarReasons>;newsReasons?:Record<string,NewsReasons>};
export type RetainedContext=ContextVersion&{manifest:ContextManifest;payload:ContextPayload};
export type InstrumentContext={schemaVersion:2;capturedAt:string;instrumentId:string;contextVersion:ContextVersion;market:TrackerSnapshot['markets'][number]|null;card:TrackerAnalysis['cards'][number]|null;priceRecords:CacheRecord[];assessmentFeeds:TrackerSnapshot['feeds'];calendar:SharedCalendar['events'];calendarTruncated:boolean;calendarReasons?:CalendarReasons;macroVersions?:MacroVersion[];newsReasons?:NewsReasons;limitations:string[];missingMarket:boolean};

export type SavedInstrumentContext=InstrumentContext|Omit<InstrumentContext,'schemaVersion'|'contextVersion'>&{schemaVersion:1;contextVersion?:undefined};
