'use client';
import type {ReactNode} from 'react';
import {useLanguage} from './LanguageProvider';
export default function I18nText({children}:{children:ReactNode}){
 const {t}=useLanguage();return typeof children==='string'?t(children):children;
}
