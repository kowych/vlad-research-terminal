begin;
create table if not exists daily_session_plans (
 day date primary key, version integer not null check(version>0), content jsonb not null,
 updated_at timestamptz not null default clock_timestamp()
);
create table if not exists daily_session_plan_revisions (
 day date not null,version integer not null,content jsonb not null,
 saved_at timestamptz not null default clock_timestamp(),primary key(day,version)
);
create or replace function preserve_session_plan() returns trigger language plpgsql as $$begin raise exception 'Session plan history is immutable';end $$;
do $$begin
 if not exists(select 1 from pg_trigger where tgrelid='daily_session_plan_revisions'::regclass and tgname='immutable_session_plan') then
 create trigger immutable_session_plan before update or delete on daily_session_plan_revisions for each row execute function preserve_session_plan();end if;
end $$;
commit;
