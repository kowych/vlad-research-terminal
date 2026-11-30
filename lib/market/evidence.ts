import type {RetainedContext,InstrumentContext} from './context-contract';
import {newsSourceCoverage} from '../news/context';
// Data-only, reproducible input for later human/AI analysis. No generated judgement.
export function evidencePacket(retained:RetainedContext,instrument:InstrumentContext){
 return {schemaVersion:1,kind:'instrument-research-evidence',instrumentId:instrument.instrumentId,contextVersion:instrument.contextVersion,
 asOf:retained.asOf,technical:{priceLocation:instrument.priceLocation,card:instrument.card,input:retained.payload.input,inputRefs:retained.manifest.inputs},
 calendar:{events:instrument.calendar,reasons:instrument.calendarReasons,coverage:retained.manifest.calendar.coverage},
 currencyBias:instrument.currencyBias??null,currencyScores:retained.manifest.currencyScores??null,macro:instrument.macroVersions??[],news:instrument.newsReasons??null,newsSourceCoverage:newsSourceCoverage(retained.manifest.newsVersion,retained.asOf),
 limitations:retained.manifest.limitations,instructions:['Separate source facts from interpretation.','Cite the supplied input, observation, occurrence, result, thread and article identities.','Use only locally available evidence in this retained version.','Missing or stale evidence is not proof of no risk.','No causal direction, forecast validity or trading recommendation is established by this packet.']};
}
