'use client';
import Link from 'next/link';
import I18nText from './I18nText';

export default function NewsRefresh({owner=false}:{owner?:boolean}){
 return owner?<div className="news-refresh"><Link className="news-refresh-button" href="/daily"><I18nText>{'Update in Daily →'}</I18nText></Link></div>:null;
}
