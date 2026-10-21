import type {ReactNode} from 'react';
import I18nText from './I18nText';
import styles from './SectionToolbar.module.css';

export default function SectionToolbar({title,actions,controlActions,children,meta}:{title?:string;actions?:ReactNode;controlActions?:ReactNode;children?:ReactNode;meta?:ReactNode}){
 return <>
  {(title||actions)&&<header className={styles.header}>
   {title&&<h2><I18nText>{title}</I18nText></h2>}
   <div className={styles.actions}>{actions}</div>
  </header>}
  {(children||controlActions)&&<div className={`${styles.controls} ${title||actions?"":styles.standaloneControls}`}>{children}{controlActions&&<div className={styles.controlActions}>{controlActions}</div>}</div>}
  {meta&&<div className={styles.meta}>{meta}</div>}
 </>;
}
