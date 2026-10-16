import type {ReactNode} from 'react';
import I18nText from './I18nText';
import styles from './SectionToolbar.module.css';

export default function SectionToolbar({title,actions,children,meta}:{title?:string;actions?:ReactNode;children?:ReactNode;meta?:ReactNode}){
 return <>
  <header className={styles.header}>
   {title&&<h2><I18nText>{title}</I18nText></h2>}
   <div className={styles.actions}>{actions}</div>
  </header>
  {children&&<div className={styles.controls}>{children}</div>}
  {meta&&<div className={styles.meta}>{meta}</div>}
 </>;
}
