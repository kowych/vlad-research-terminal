import PageHeader from '@/components/PageHeader';import News from '../../../components/News';import {DemoNotice} from '../../../components/Notices';
export const metadata={title:'World context'};export default function World(){return <section className="page-shell"><PageHeader title="World context"/><DemoNotice/><News/></section>;}
