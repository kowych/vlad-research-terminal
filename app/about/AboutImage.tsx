'use client';
import Image from 'next/image';
import {useLanguage} from '@/components/LanguageProvider';
const description='Public Daily demo with an explicit DEMO notice and instrument cards; this is not the private AI review.';
export default function AboutImage(){const {t}=useLanguage();return <Image src="/about/research-daily-demo-20261116.jpg" width={1280} height={560} unoptimized alt={t(description)??description}/>;}
