import {Suspense} from 'react';import PublicJournal from '../../components/Journal';import {snapshot} from '../../server';
export const metadata={title:'Trading Journal'};export default function Journal(){const {asOf,month,journal}=snapshot();return <Suspense fallback={<div className="loading-reserve"/>}><PublicJournal data={{asOf,month,journal}}/></Suspense>;}
