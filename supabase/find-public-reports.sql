-- Optional. Run in your own Supabase SQL editor to find candidate JSON reports.
-- Only function names are returned. No functions are called, no table rows are read.
-- Check each function's definition and permissions before sharing a report.
select p.proname as report_name, '/rest/v1/rpc/' || p.proname as report_path
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prokind = 'f'
  and p.pronargs = 0 and not p.proretset
  and p.provolatile in ('i','s') and not p.prosecdef
  and p.prorettype in ('json'::regtype,'jsonb'::regtype)
  and p.proname ~ '^[a-z][a-z0-9_]{0,48}$'
  and has_function_privilege('anon',p.oid,'execute')
  and not exists (
    select 1 from pg_catalog.pg_proc other
    where other.pronamespace = p.pronamespace and other.proname=p.proname and other.oid<>p.oid
  )
order by p.proname;
