-- Adapt column names to your app. Review the existing SELECT policies first.
-- This migration creates one read-only function and never changes table permissions.
begin;
do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_class
    where oid = 'public.tickets'::regclass and relrowsecurity
  ) then
    raise exception 'Enable and test RLS on tickets before adding the report';
  end if;
end $$;

create function public.nnt_queue_report() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'open', count(*) filter (where status = 'open'),
    'pending', count(*) filter (where status = 'pending'),
    'resolvedLast7Days', count(*) filter (where status = 'resolved'
      and updated_at between now() - interval '7 days' and now()),
    'urgent', count(*) filter (where priority = 'urgent'),
    'unresolvedUrgent', count(*) filter (where priority = 'urgent' and status in ('open','pending'))
  )
  from public.tickets;
$$;
revoke all on function public.nnt_queue_report() from public, anon, authenticated;
grant execute on function public.nnt_queue_report() to authenticated;
commit;
