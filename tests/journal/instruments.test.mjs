import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moduleUrl} from '../../scripts/server-module-loader.mjs';
const {JOURNAL_INSTRUMENTS,journalInstrument,searchJournalInstruments}=await import(moduleUrl(new URL('../../lib/journal/instruments.ts',import.meta.url)));
test('Journal selection uses canonical IDs and search names/aliases, excludes DXY and altcoins without breaking old DXY links',()=>{
 for(const [term,id] of [['EURUSD','eur-usd'],['BTC','btc-usd'],['Ethereum','eth-usd'],['Gold','xau-usd'],['золото','xau-usd'],['серебро','xag-usd'],['биткоин','btc-usd'],['silver','xag-usd'],['WTI','wti-crude'],['USOIL','wti-crude']])assert(searchJournalInstruments(term).some(i=>i.id===id),term);
 assert(!JOURNAL_INSTRUMENTS.some(i=>i.id==='dxy'));assert.equal(journalInstrument('DXY').id,'dxy');assert.equal(journalInstrument('SOL'),null);assert.equal(searchJournalInstruments('Brent').length,0);
});
