import HomeView from '../components/home/HomeView';
import GlobeHero from '../components/home/GlobeHero';
import {snapshot} from '../server';
export default function Home(){const data=snapshot();return <HomeView data={data} hero={<GlobeHero data={data}/>}/>;}
