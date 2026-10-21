import releaseContracts from '@/data/fundamental-release-contracts.json';
import {releaseState,type ReleaseWatch} from './release-readiness';
import type {ReadinessIssue} from './currency-ranking';

type SourceFact=Partial<Pick<Parameters<typeof releaseState>[0],'observationId'|'externalId'|'periodEnd'|'value'|'officialRelease'>> & {seriesId:string;sourceSlug:string;externalId:string;indicator:string;frequency:string;name:string;period:string|null;checkedAt:string|null;errorCode:string|null};
type RequiredSeries={source:string;external:string;indicator:string;frequency:string;dataset:string};
const us=(external:string,indicator:string,frequency='monthly'):RequiredSeries=>({source:'fred',external,indicator,frequency,dataset:'fred:'+external});
const euro=(external:string,indicator:string,frequency='monthly'):RequiredSeries=>({source:'eurostat-data',external,indicator,frequency,dataset:'eurostat:EA21:'+external});
const ecb=(external:string,indicator:string,dataset:string):RequiredSeries=>({source:'ecb-data-portal',external,indicator,frequency:'daily',dataset});
// Contracts name exact native statistics. Unsupported policy/version and comparison
// contracts remain explicit gaps; a new feed never makes the whole economy ready.
export const requiredSeries:Record<string,RequiredSeries[]>={
 us:[us('CPIAUCSL','cpi'),us('CPILFESL','core-cpi'),us('PCEPI','pce-index'),us('PCEPILFE','core-pce-index'),us('UNRATE','unemployment-rate'),us('PAYEMS','nonfarm-payrolls'),us('A191RL1Q225SBEA','real-gdp-growth','quarterly'),us('DFEDTARL','policy-target-lower','daily'),us('DFEDTARU','policy-target-upper','daily'),us('GDP','nominal-gdp-level','quarterly'),us('IEABC','current-account-balance','quarterly'),us('IIPUSNETIQ','net-international-investment-position','quarterly')],
 gb:[...['D7G7:MM23','DKO8:MM23','MGSX:LMS','IHYQ:QNA','YBHA:QNA','HBOP:PNBP','HBQC:PNBP'].map((external,index)=>({source:'ons',external,indicator:['cpi','core-cpi','unemployment-rate','real-gdp-growth','nominal-gdp-level','current-account-balance','net-international-investment-position'][index],frequency:index<3?'monthly':'quarterly',dataset:'ons:'+external})),{source:'bank-of-england',external:'IUDBEDR',indicator:'policy-rate',frequency:'daily',dataset:'boe:bank-rate'}],
 au:[...['A130393721F','A130400382R','A84423050A','A84423043C','A2304370T','A2304402X','A2304418T','A3533808F','A3484240C'].map((external,index)=>({source:'abs',external,indicator:['cpi','trimmed-mean-inflation-yoy','unemployment-rate','employment-level','real-gdp-growth','real-gdp-level','nominal-gdp-level','current-account-balance','net-international-liability-position'][index],frequency:index<4?'monthly':'quarterly',dataset:'abs:'+['cpi','cpi','labour','labour','gdp','gdp','gdp','external','external'][index]})),{source:'abs',external:'A3535187L',indicator:'current-account-balance',frequency:'quarterly',dataset:'abs:external'}],
 jp:[...['00200573:2025:m01-1:01:01:1','00200573:2025:m01-1:03:01:1','00200573:2025:m01-1:03:01:2','00200573:2025:m01-1:03:01:5','00200573:2025:m01-1:03:01:6'].map((external,index)=>({source:'statistics-bureau-japan',external,indicator:['cpi-index','cpi','core-cpi','core-cpi-ex-fresh-food-energy','cpi-ex-food-ex-alcohol-and-energy'][index],frequency:'monthly',dataset:'sbj:cpi-japan'})),{source:'cabinet-office-japan',external:'SNA:nominal-original:GDP',indicator:'nominal-gdp-level',frequency:'quarterly',dataset:'esri:nominal-gdp'},{source:'boj',external:'BPBP6JYNCB',indicator:'current-account-balance',frequency:'monthly',dataset:'boj:external:current-account'},{source:'boj',external:'BPBP6PN9',indicator:'net-international-investment-position',frequency:'quarterly',dataset:'boj:external:niip'}],
 nz:[...['CPIQ.SE9AAC','SNEQ.SG01RSC00B01:qoq','SNEQ.SG01RSC00B01:level','SNEQ.SG03AB01GE00S900','HLFQ.S1F3S','HLFQ.S1A3S','BOPQ.S06AC100000000D','IIPQ.S06AA100000000Q','BOPQ.S06AR00CABTOGDP','BOPQ.S06AR0NIIPTOGDP'].map((external,index)=>({source:'stats-nz',external,indicator:['cpi','real-gdp-growth','real-gdp-level','nominal-gdp-level','unemployment-rate','employment-level','current-account-balance','net-international-investment-position','current-account-gdp-ttm','niip-gdp-ttm'][index],frequency:'quarterly',dataset:'statsnz:'+['cpi','gdp','gdp','nominal','labour','labour','bop','bop','bop','bop'][index]}))],
 ca:[...['18100004:2.2.0.0.0.0.0.0.0.0','14100287:1.7.1.1.1.1.0.0.0.0','14100287:1.3.1.1.1.1.0.0.0.0','36100104:1.1.1.30.0.0.0.0.0.0','36100104:1.2.1.30.0.0.0.0.0.0','36100018:1.3.1.0.0.0.0.0.0.0','36100485:1.25.1.1.0.0.0.0.0.0'].map((external,index)=>({source:'statcan',external,indicator:['cpi-index','unemployment-rate','employment-level','real-gdp-level','nominal-gdp-level','current-account-balance','net-international-investment-position'][index],frequency:index<3?'monthly':'quarterly',dataset:'statcan:'+external.split(':')[0]})),{source:'bank-of-canada',external:'V39079',indicator:'policy-rate',frequency:'daily',dataset:'boc:V39079'},{source:'bank-of-canada',external:'CPI_TRIM',indicator:'trimmed-mean-inflation-yoy',frequency:'monthly',dataset:'boc:CPI_TRIM'}],
 'euro-area':[euro('prc_hicp_minr:TOTAL:RCH_A:EA21','cpi'),euro('prc_hicp_minr:TOT_X_NRG_FOOD:RCH_A:EA21','core-cpi'),euro('une_rt_m:SA:TOTAL:PC_ACT:EA21','unemployment-rate'),euro('namq_10_gdp:CLV_PCH_PRE:SCA:B1GQ:EA21','real-gdp-growth','quarterly'),ecb('FM.B.U2.EUR.4F.KR.DFR.LEV','deposit-facility-rate','ecb:dfr'),ecb('FM.B.U2.EUR.4F.KR.MRR_FR.LEV','policy-rate','ecb:mro'),euro('namq_10_gdp:CP_MEUR:NSA:B1GQ:EA21','nominal-gdp-level','quarterly'),euro('bop_eu6_q:MIO_EUR:NSA:CA:BAL:S1:S1:EXT_EA21:EA21','current-account-balance','quarterly'),euro('bop_iip6_q:MIO_EUR:FA:N_LE:S1:S1:EXT_EA21:EA21','net-international-investment-position','quarterly')],
};
export function economySourceReadiness(slug:string,currency:string,facts:SourceFact[],cutoff:string,events:ReleaseWatch[]):ReadinessIssue[]{
 const expected=requiredSeries[slug];
 if(!expected)return [{code:'source-contract-gap',detail:'Ranking-critical source definitions and release contracts are not yet verified for '+currency+'.'}];
 const issues:ReadinessIssue[]=[];
 if(['gb','ca','nz','jp','au'].includes(slug))issues.push({code:'source-contract-gap',detail:'Policy guidance and comparable analysis inputs still require verified contracts for '+currency+'.'});
 for(const definition of expected){
  const fact=facts.find(f=>f.externalId===definition.external&&f.sourceSlug===definition.source);
  if(!fact){issues.push({code:'missing-series',detail:definition.source+':'+definition.external});continue;}
  if(fact.indicator!==definition.indicator||fact.frequency!==definition.frequency){issues.push({code:'series-definition-gap',detail:fact.name,seriesId:fact.seriesId});continue;}
  const contract=releaseContracts.entries.find(c=>c.dataset===definition.dataset);
  const watch=releaseState({...fact,cutoff,checkedAt:fact.checkedAt,period:fact.period,errorCode:fact.errorCode,
   events:events.filter(e=>e.currency===currency&&!!contract?.titles.includes(e.title))});
  if(watch.status!=='verified')issues.push({code:watch.status,detail:fact.name,seriesId:fact.seriesId});
 }
 return issues;
}
