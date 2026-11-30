import 'server-only';
import {readFileSync} from 'node:fs';
import type {PublicSnapshot} from '@/lib/public-site/snapshot';
export function snapshot():PublicSnapshot{const file=process.env.RESEARCH_PUBLIC_INPUT;if(!file)throw Error('Use npm run public:build to prepare a public snapshot.');return JSON.parse(readFileSync(file,'utf8'));}
