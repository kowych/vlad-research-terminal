import 'server-only';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {query} from '@/lib/database';
import {readSavedDailySnapshot} from './daily-publication.server';
import type {TrackerJob} from './types';
export async function readTrackerSnapshot(){return readSavedDailySnapshot();}
const jobColumns = `id::text, status, completed, total, phase, failed_instruments,
  created_at::text, updated_at::text, finished_at::text`;
type JobRow = { id: string; status: TrackerJob["status"]; completed: number; total: number; phase: string; failed_instruments: string[]; created_at: string; updated_at: string; finished_at: string | null };
const mapJob = (row: JobRow): TrackerJob => {
 const expired=['queued','running'].includes(row.status)&&Date.now()-Date.parse(row.updated_at)>600000;
 return { id: row.id, status: expired?'failed':row.status, completed: row.completed, total: row.total, phase: expired?'Worker heartbeat expired':row.phase, failedInstruments: row.failed_instruments, createdAt: row.created_at, updatedAt: row.updated_at, finishedAt: row.finished_at };
};
async function expireAbandonedJobs() {
  await query(`update fx_tracker_refresh_jobs set status = 'failed', phase = 'worker heartbeat expired', finished_at = now(), updated_at = now()
    where status in ('queued', 'running') and updated_at < now() - interval '10 minutes'`);
}
export async function latestRefreshJob(): Promise<TrackerJob | null> {
  const { rows } = await query<JobRow>(`select ${jobColumns} from fx_tracker_refresh_jobs order by created_at desc limit 1`);
  return rows[0] ? mapJob(rows[0]) : null;
}
export async function startRefreshJob({pricesOnly=false,h1Only=false,poiOnly=false,allData=false,dailyData=false,analysisOnly=false,fullUpdate=false}:{pricesOnly?:boolean;h1Only?:boolean;poiOnly?:boolean;allData?:boolean;dailyData?:boolean;analysisOnly?:boolean;fullUpdate?:boolean}={}) {
  await expireAbandonedJobs();
  const { rows } = await query<JobRow>(`insert into fx_tracker_refresh_jobs (status,phase) values ('queued',$1)
    on conflict (singleton) where status in ('queued', 'running') do nothing returning ${jobColumns}`,[fullUpdate?'daily-full:queued':'queued']);
  if (!rows.length) {
    const { rows: active } = await query<JobRow>(`select ${jobColumns} from fx_tracker_refresh_jobs where status in ('queued', 'running') order by created_at desc limit 1`);
    return { created: false, job: active[0] ? mapJob(active[0]) : await latestRefreshJob() };
  }
  const job = mapJob(rows[0]);
  try {
    const worker = path.join(process.cwd(), fullUpdate?'scripts/daily-full-worker.mjs':analysisOnly?"scripts/daily-analysis-worker.mjs":"scripts/daily-worker.mjs");
    const child = spawn(process.execPath, [worker, job.id, ...(dailyData?['--daily-data']:allData?['--all-data']:poiOnly?['--poi-only']:h1Only?['--h1-only']:pricesOnly?['--prices-only']:[])], { cwd: process.cwd(), env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" }, detached: true, stdio: "ignore" });
    await new Promise<void>((resolve, reject) => { child.once("error", reject); child.once("spawn", resolve); });
    child.unref();
    if(fullUpdate)child.once('exit',code=>{if(code!==0)void query("update fx_tracker_refresh_jobs set status='failed',phase='daily-full:worker-exited',finished_at=clock_timestamp(),updated_at=clock_timestamp() where id=$1 and status in ('queued','running')",[job.id]).catch(()=>{});});
  } catch {
    await query("update fx_tracker_refresh_jobs set status = 'failed', phase = $2, finished_at = now(), updated_at = now() where id = $1", [job.id,fullUpdate?'daily-full:worker-start-failed':'worker could not start']);
    return { created: true, job: await latestRefreshJob() };
  }
  return { created: true, job };
}
