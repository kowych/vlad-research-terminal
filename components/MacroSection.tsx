import type {ReactNode} from 'react';
import I18nText from './I18nText';
import toolbar from './SectionToolbar.module.css';
import styles from './MacroSection.module.css';

export default function MacroSection({id,title,children,initiallyOpen=false}:{id:string;title:string;children:ReactNode;initiallyOpen?:boolean}){
 return <details id={id} className={styles.section} open={initiallyOpen}>
  <summary className={`${toolbar.header} ${styles.toggle}`}><h2><I18nText>{title}</I18nText></h2><span className={styles.indicator} aria-hidden="true"/></summary>
  <div className={styles.content}>{children}</div>
 </details>;
}
