import FxTracker from '@/components/FxTracker';import PageHeader from '@/components/PageHeader';import {demoDaily,DEMO_AT} from '@/lib/public-site/demo';import {snapshot} from '../../server';
import {DemoNotice,SnapshotNotice} from '../../components/Notices';
export const metadata={title:'Daily'};
export default function Daily(){return <section className="page-shell public-daily"><PageHeader title="Daily"/><SnapshotNotice asOf={snapshot().asOf}/><DemoNotice/><FxTracker initialSnapshot={demoDaily()} initialNow={DEMO_AT} refreshEnabled={false} publicSnapshot/></section>;}
