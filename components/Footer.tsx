import I18nText from '@/components/I18nText';
import Link from 'next/link';
import FooterArt from './FooterArt';
import styles from './Footer.module.css';
const columns=[
 {title:'Research',links:[{href:'/daily',label:'Daily'},{href:'/macro',label:'Macro'},{href:'/research',label:'Research'}]},
 {title:'Journal',links:[{href:'/journal',label:'Trading Journal'}]},
 {title:'Author',links:[{href:'/about',label:'About'}]},
];
export default function Footer({showResearch=true,demoDaily=false}:{showResearch?:boolean;demoDaily?:boolean}){return <footer className={styles.footer}>
 <div className={styles.inner}>
  <div><p className={styles.brand}>MUKLANOVICH RESEARCH</p><p className={styles.description}>From scattered market data to a reviewed decision.</p></div>
  <div className={styles.columns}>{columns.map(column=><div key={column.title}><h2>{column.title}</h2>
   {column.links.filter(link=>showResearch||link.href!=='/research').map(link=><Link key={link.href} href={link.href}><I18nText>{demoDaily&&link.href==='/daily'?'Daily · demo':link.label}</I18nText></Link>)}
   {column.title==='Author'&&<><a href="https://www.linkedin.com/in/uladzislmuklan/" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a><a href="https://github.com/kowych" target="_blank" rel="noopener noreferrer">GitHub ↗</a></>}</div>)}</div>
 </div>
 <FooterArt/>
</footer>;}
