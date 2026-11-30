import {instant,type Idea,type DemoImage} from './model';

// Hidden legacy level belongs to the explicitly agreed base, never FormData.
export function ideaFormInput(data:FormData,images:DemoImage[],base?:Idea){
 const field=(name:string)=>String(data.get(name)??'');
 return {sourceLanguage:field('sourceLanguage') as 'ru'|'en',isPublic:base?field('isPublic')!=='private':true,title:field('title'),direction:field('direction') as Idea['direction'],at:instant(field('at'),field('atOffset')||undefined),thought:field('thought'),marketIntent:field('marketIntent'),marketProgress:field('marketProgress'),entryConditions:field('conditions'),invalidation:field('invalidation'),invalidationLevel:base?.invalidationLevel??null,images};
}
