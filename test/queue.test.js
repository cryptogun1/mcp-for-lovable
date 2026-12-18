import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { source, readReport } from './report.js';

const ref = 'abcdefghijabcdefghij';
const iss = 'https://' + ref + '.supabase.co/auth/v1';
function user(claims = {}) {
  const payload = { iss, role: 'authenticated', sub: 'test', exp: Date.now()/1000+600, ...claims };
  return { QUEUE_PROJECT: ref, QUEUE_PUBLIC_KEY: 'sb_publishable_example',
    QUEUE_USER_TOKEN: 'test.' + Buffer.from(JSON.stringify(payload)).toString('base64url') + '.test' };
}
test('incomplete config, admin roles, other projects and expired sessions fail closed', () => {
  assert.throws(() => source([], user()));
  assert.throws(() => source(['--supabase'], {}));
  for (const claim of [{role:'service_role'}, {is_anonymous:true}, {exp:1}, {iss:'other'}]) {
    assert.throws(() => source(['--supabase'], user(claim)));
  }
});
test('only allow five counts and a fixed Supabase destination', async () => {
  const config = source(['--supabase'], user());
  const counts = { open:1, pending:0, urgent:1, unresolvedUrgent:1, resolvedLast7Days:0 };
  assert.deepEqual(await readReport(config, async (url, opts) => {
    assert.equal(url, 'https://' + ref + '.supabase.co/rest/v1/rpc/nnt_queue_report');
    assert.equal(opts.redirect, 'error');
    return Response.json(counts);
  }), counts);
  for (const data of [{email:'hidden'}, {open:-1}, {urgent:0}, {pending:1.1}]) {
    await assert.rejects(readReport(config, () => Response.json({...counts, ...data})));
  }
  await assert.rejects(readReport(config, () => Response.json(counts, {status:401})));
});
test('Postgres fixture isolates two customers and denies anon', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create table public.tickets(customer text, status text, priority text, updated_at timestamptz default now());
      insert into tickets values ('a','open','urgent',default),('a','resolved','normal',default),
        ('b','pending','normal',default),('b','resolved','urgent',now()-interval '8 days');
      grant select on tickets to authenticated;`);
    const sql = await readFile(new URL('./report.sql', import.meta.url), 'utf8');
    await assert.rejects(db.exec(sql), /Enable and test RLS/);
    await db.exec(`rollback; alter table tickets enable row level security;
      create policy own on tickets for select to authenticated
      using(customer = current_setting('test.customer',true));`);
    await db.exec(sql);
    const get = async () => (await db.query('select public.nnt_queue_report() as report')).rows[0].report;
    await db.exec("set role authenticated; set test.customer = 'a'");
    assert.deepEqual(await get(), {open:1, pending:0, urgent:1, unresolvedUrgent:1, resolvedLast7Days:1});
    await db.exec("set test.customer = 'b'");
    assert.deepEqual(await get(), {open:0, pending:1, urgent:1, unresolvedUrgent:0, resolvedLast7Days:0});
    await db.exec('reset role; set role anon');
    await assert.rejects(get(), /permission denied/);
  } finally { await db.close(); }
});


test('public discovery skips private, volatile, overloaded and definer functions', async ()=>{
  const db=new PGlite();
  try{
    await db.exec(`create role anon;
      create function allowed() returns json language sql stable as 'select null::json';
      create function blocked() returns json language sql stable as 'select null::json';
      revoke execute on function blocked() from public;
      create function unsafe() returns json language sql stable security definer as 'select null::json';
      create function writes() returns json language sql volatile as 'select null::json';
      create function multi() returns json language sql stable as 'select null::json';
      create function multi(int) returns json language sql stable as 'select null::json';`);
    const sql=await readFile(new URL('./find-public-reports.sql',import.meta.url),'utf8');
    assert.deepEqual((await db.query(sql)).rows,[{report_name:'allowed',report_path:'/rest/v1/rpc/allowed'}]);
  }finally{await db.close();}
});
