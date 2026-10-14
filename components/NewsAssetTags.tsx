"use client";

import I18nText from "@/components/I18nText";
import {useLanguage} from "@/components/LanguageProvider";
import type {DecisionNews} from '@/lib/news/decision';
import styles from './NewsTimeline.module.css';
export default function NewsAssetTags({decision,explain=false}:{decision?:DecisionNews|null;explain?:boolean}){
 const {t}=useLanguage();
 return <div className={styles.exposure}>
  <div className={styles.assetTags} aria-label={t("Related assets")}>{decision?decision.assets.map(asset=><span key={asset.id} className={styles.asset} title={asset.reason}><I18nText>{asset.label}</I18nText></span>):<span className={styles.worldTag}><I18nText>{"World context · asset impact unconfirmed"}</I18nText></span>}{decision?.energyLabel&&<span className={styles.worldTag}><I18nText>{decision.energyLabel}</I18nText></span>}</div>
  {explain&&decision&&<><p className={styles.notice}><I18nText>{decision.review}</I18nText></p><p className={styles.meta}><I18nText>{decision.assets.map(a=>`${a.label}: ${a.reason}`).join(' ')}</I18nText></p></>}
 </div>;
}
