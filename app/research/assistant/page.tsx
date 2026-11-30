import {redirect} from 'next/navigation';
import {isOwner} from '@/lib/positions/owner.server';
import AiResearchAssistant from '@/components/AiResearchAssistant';
export const dynamic='force-dynamic';
export const metadata={title:'Private AI Research Assistant',robots:{index:false,follow:false}};
export default async function AssistantPage(){if(!await isOwner())redirect('/owner?next=%2Fresearch%2Fassistant');return <section className="page-shell"><AiResearchAssistant/></section>;}
