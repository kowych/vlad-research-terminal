'use client';
// One product frame per language and theme; the narrow crop is legible on a phone. Frames are captures of the published public site.
import {useLanguage} from '@/components/LanguageProvider';
import s from './about.module.css';
type Size=[number,number];
export default function AboutImage({name,alt,wide,narrow}:{name:string;alt:string;wide:Size;narrow:Size}){
 const {locale,t}=useLanguage();const lang=locale==='ru'?'ru':'en';
 return <>{(['light','dark'] as const).map(theme=><picture key={theme} className={s[theme]}>
  <source media="(max-width:700px)" srcSet={`/about/${name}-narrow-${lang}-${theme}.png`} width={narrow[0]} height={narrow[1]}/>
  <img className={s.img} src={`/about/${name}-wide-${lang}-${theme}.png`} width={wide[0]} height={wide[1]} alt={t(alt)} decoding="async"/>
 </picture>)}</>;
}
