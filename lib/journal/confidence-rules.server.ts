import 'server-only';
import type {ConfidenceBand} from './confidence';
export const CONFIDENCE_RULES:readonly ConfidenceBand[]=[
 {min:0,max:4,grade:'Pass',comment:'Pass. Do not enter.',commentRu:'Пропустить. Не входить.'},
 {min:5,max:5,grade:'B',comment:'Observe. Skip this entry and wait for the next opportunity.',commentRu:'Наблюдать. Пропустить этот вход и дождаться следующей возможности.'},
 {min:6,max:7,grade:'B+',comment:'Small starter to stay engaged. Risk: 0.5%. Add on confirmed trend continuation only after price moves away from the original entry level—never at the same level.',commentRu:'Небольшой первый вход, чтобы оставаться в движении. Риск: 0.5%. Добавлять только при подтверждённом продолжении тренда после ухода цены от первоначального уровня входа — никогда на том же уровне.'},
 {min:8,max:9,grade:'A−',comment:'Strong setup; almost everything aligns. Risk: 1–1.5%.',commentRu:'Сильный сетап; почти всё совпадает. Риск: 1–1.5%.'},
 {min:10,max:10,grade:'A+',comment:'Exceptional setup: zone, HTF and macro align. Risk: 1.5%+.',commentRu:'Исключительный сетап: зона, старший таймфрейм и макро совпадают. Риск: 1.5%+.'},
];
