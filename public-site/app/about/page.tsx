import AboutPage,{metadata as base} from '@/app/about/page';
export default AboutPage;
// Public preview for links to /about; the shared page keeps its own title and description.
export const metadata={...base,openGraph:{type:'profile',siteName:'Muklanovich Research',title:'Uladzislau Muklanovich — data analytics, automation and Applied AI',description:base.description,url:'/about/',images:[{url:'/og.png',width:1200,height:630,alt:'Muklanovich Research: from scattered market data to a reviewed decision'}]}};
