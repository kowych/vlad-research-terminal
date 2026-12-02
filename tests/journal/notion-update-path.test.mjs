// Notion → draft → update text and language contract (review 2026-11-30, fixes D1–D3).
// Expectations come from the user contract. Against an older build: PILOT_TEST_RUNTIME=<runtime> node --test tests/journal/notion-update-path.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sourceUrl,moduleUrl} from '../research/runtime.mjs';

const {notionDrafts,notionThoughtText,notionEditorText,notionStatus}=await import(moduleUrl(sourceUrl('lib/journal/notion-import.ts')));
const {journalInstrument}=await import(moduleUrl(sourceUrl('lib/journal/instruments.ts')));
const clean=(thought,instrument='eur-usd',direction='LONG')=>notionThoughtText({instrument,direction,thought});
const block=lines=>'\n<details>\n<summary>Для Journal · EUR/USD</summary>\n'+lines.join('\n')+'\n</details>';

const editorLanguage=item=>notionEditorText(item).sourceLanguage;

test('P1 binding uses whole instruments; neighbouring pairs and lone currencies do not mix',()=>{
 const drafts=notionDrafts('T','## EUR/USD\nLONG. Вход 1.0950, стоп 1.0900, тейк 1.1050.\n## EUR/GBP\nSHORT. Вход 0.8400, стоп 0.8450, тейк 0.8300.\n## USD/JPY\nНаблюдаю.');
 assert.deepEqual(drafts.map(d=>d.instrument),['eur-usd','eur-gbp','usd-jpy']);
 const [eurUsd]=drafts;
 assert.equal(eurUsd.direction,'LONG');assert.equal(eurUsd.entry.value,1.095);
 assert(!/0\.84|SHORT|Наблюдаю/.test(eurUsd.thought));
 for(const lone of ['EUR','USD','eur','usd'])assert.equal(journalInstrument(lone),null,lone);
});

test('T1 an exact repeat of the author text is removed from the editor',()=>{
 const prose='LONG. Жду ретест зоны 1.0950.';
 assert.equal(clean(prose+block(['LONG. Жду ретест зоны 1.0950.'])),prose);
});

test('T2a D1: a rationale with the opposite conclusion stays in the editor',()=>{
 const prose='Вхожу в лонг: сопротивление уже пробито, жду ретест зоны.';
 const opposite='Обоснование: Не вхожу в лонг: сопротивление ещё не пробито, жду ретест зоны.';
 assert(clean(prose+block([opposite])).includes(opposite));
});

test('T2b D1: a block line negated in the author text is not treated as a repeat',()=>{
 const prose='Не жду ретест зоны, вхожу по рынку.';
 assert(clean(prose+block(['жду ретест зоны'])).split('\n').includes('жду ретест зоны'));
});

test('T3 D1: a different level that is a text prefix of the author level stays',()=>{
 const prose='LONG. Вход 1.0950, стоп 1.0900.';
 assert(clean(prose+block(['Вход 1.09'])).endsWith('Вход 1.09'));
});

test('T4 D1: a block price equal to a number with another role stays',()=>{
 const prose='LONG. Вход 1.0950, стоп 1.0900.';
 assert(clean(prose+block(['Цена входа: 1.0900'])).endsWith('Цена входа: 1.0900'));
});

test('T5 a general section is not copied into a pair (limit, not a defect)',()=>{
 const [eurUsd]=notionDrafts('T','## Общее\nРынок в risk-off, доллар сильный.\n## EUR/USD\nLONG. Вход 1.09.');
 assert.equal(eurUsd.instrument,'eur-usd');assert(!eurUsd.thought.includes('risk-off'));
});

test('T6 D3: a draft longer than the editor limit is not shortened silently',()=>{
 const [draft]=notionDrafts('T','## EUR/USD\nLONG. '+'Длинное наблюдение. '.repeat(600));
 const full=notionThoughtText(draft),editor=notionEditorText(draft);
 assert(full.length>10000);assert.equal(editor.thought,full.slice(0,10000));
 assert(editor.notices.some(i=>/10,000/.test(i)),'editor gets '+editor.thought.length+' of '+full.length+' characters without a notice');
 assert.deepEqual(notionEditorText({...draft,thought:'LONG. Коротко.'}).notices,[]);
});

test('L2 D2: Russian service markup does not decide the language of English author text',()=>{
 const thought='LONG. Waiting for a retest of resistance.'+block(['Instrument: EUR/USD · LONG']);
 assert.equal(clean(thought),'LONG. Waiting for a retest of resistance.');
 assert.equal(editorLanguage({thought,instrument:'eur-usd',direction:'LONG'}),'en');
});

test('L3 mixed author text is pre-labelled RU and the user is told to check the language; tickers are not English prose',()=>{
 const mixed=notionEditorText({thought:'LONG EUR/USD. Waiting for the retest, потом решу.',instrument:'eur-usd',direction:'LONG'});
 assert.equal(mixed.sourceLanguage,'ru');assert(mixed.notices.some(n=>/mixes Russian and English/.test(n)));
 assert.equal(editorLanguage({thought:'LONG EUR/USD. Waiting for the retest.',instrument:'eur-usd',direction:'LONG'}),'en');
 assert.deepEqual(notionEditorText({thought:'Лонг. DXY и FVG на H4, жду ретест.',instrument:'eur-usd',direction:'LONG'}).notices,[]);
});

test('T7 a Notion page mention keeps its visible title without service markup',()=>{
 const text=clean('См. <mention-page url="https://app.notion.com/p/abc">26 ноября 2026 · Мысли по рынку</mention-page>, жду ретест.');
 assert.equal(text,'См. 26 ноября 2026 · Мысли по рынку, жду ретест.');assert.equal(notionEditorText({thought:text,instrument:'eur-usd',direction:'LONG'}).notices.length,0);
});

test('T8 prices are removed only for the same role and value; the draft pair line only when pair and direction match',()=>{
 const prose='LONG открыт · Вход 0.8353, стоп 0.8315, тейк 0.8550.';
 const kept=clean(prose+block(['Цена входа: 0.8353','Первоначальный стоп: 0.8300','Первоначальная цель: 0.8550','Инструмент: EUR/USD · SHORT','Инструмент: EUR/USD · LONG']));
 assert.equal(kept,prose+'\n\nПервоначальный стоп: 0.8300\nИнструмент: EUR/USD · SHORT');
});

test('T9 agent card: <br> becomes lines; table row, form fields, unset fields and the review leave the thought',()=>{
 const thought='SHORT на пробой · Пробой вниз 1.2000.\n\n\t**Направление:** SHORT.<br>**Название:** Продолжение после пробоя.<br>**Мысль / обоснование:** Цена под зоной, отскока нет.<br>**Условие входа:** пробой вниз 1.2000.<br>**Направление:** не путать с HTF.<br>**Отмена / SL:** не заданы. Ловушку допускаю.<br>**Исполнение:** не заявлено.\n\tНа разбор. Цель и SL не определены.';
 const item={instrument:'gbp-usd',direction:'SHORT',thought:thought.replace(/\*\*/g,'')};
 assert.equal(notionThoughtText(item),'Цена под зоной, отскока нет.\nУсловие входа: пробой вниз 1.2000.\nНаправление: не путать с HTF.\nОтмена / SL: не заданы. Ловушку допускаю.');
 const editor=notionEditorText(item);
 assert.equal(editor.title,'GBP/USD · Продолжение после пробоя');
 // Owner request 2026-12-02: the pair's «Bias / статус» cell from the card table goes into Idea title and the list.
 const card='<table header-row="true">\n<tr>\n<td>Инструмент</td>\n<td>Bias / статус</td>\n<td>Зона</td>\n</tr>\n<tr>\n<td>GBP/USD</td>\n<td>SHORT на пробой</td>\n<td>Пробой вниз 1.2000 · без SL</td>\n</tr>\n</table>\n### EUR/USD\nLONG.';
 assert.equal(notionStatus(card,'gbp-usd'),'SHORT на пробой');assert.equal(notionStatus(card,'eur-usd'),null);assert.equal(notionStatus(null,'gbp-usd'),null);
 const more=card.replace('</table>','<tr>\n<td>GBP/USD · лимитный SHORT</td>\n<td>Исполнен → закрыт по SL · −\\$100</td>\n<td>—</td>\n</tr>\n<tr>\n<td>Nikkei · идея</td>\n<td>LONG</td>\n<td>—</td>\n</tr>\n</table>');
 assert.equal(notionStatus(more,'gbp-usd'),'SHORT на пробой / Исполнен → закрыт по SL · −$100');
 assert.equal(notionEditorText(item,'SHORT на пробой').title,'GBP/USD · SHORT на пробой · Продолжение после пробоя');
 assert.equal(notionEditorText({...item,thought:'Рост против ожидания.'},'Отменено').title,'GBP/USD · Отменено');
 assert.equal(notionEditorText({...item,thought:'Рост против ожидания.'}).title,null);
 assert.deepEqual(editor.notices,['На разбор. Цель и SL не определены.']);
 // A table row alone is the whole thought and stays.
 assert.equal(clean('Рост против ожидания · Новый вход не описан.','usd-jpy',null),'Рост против ожидания · Новый вход не описан.');
});
