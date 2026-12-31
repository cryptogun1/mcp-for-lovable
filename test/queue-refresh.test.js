import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { readReport } from '../report.js';

test('resolving and reopening an urgent ticket updates only its customer’s queue', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create table public.tickets (
        id int primary key, customer text, status text, priority text,
        updated_at timestamptz default now()
      );
      insert into public.tickets (id, customer, status, priority) values
        (1, 'a', 'open',    'urgent'),
        (2, 'a', 'pending', 'urgent'),
        (3, 'a', 'open',    'normal'),
        (4, 'b', 'open',    'urgent');
      grant select on public.tickets to authenticated;
      alter table public.tickets enable row level security;
      create policy own on public.tickets for select to authenticated
        using (customer = current_setting('test.customer', true));
    `);
    await db.exec(await readFile(new URL('../supabase/report.sql', import.meta.url), 'utf8'));

    // Use the real report and response validator. Only the HTTP transport is simulated.
    const readAs = (customer) => readReport({ url: 'https://example.invalid/report' }, async () => {
      const result = await db.transaction(async tx => {
        await tx.exec('set local role authenticated');
        await tx.query("select set_config('test.customer', $1, true)", [customer]);
        return (await tx.query('select public.nnt_queue_report() as report')).rows[0].report;
      });
      return Response.json(result);
    });
    const a = { open: 2, pending: 1, urgent: 2, unresolvedUrgent: 2, resolvedLast7Days: 0 };
    const b = { open: 1, pending: 0, urgent: 1, unresolvedUrgent: 1, resolvedLast7Days: 0 };
    assert.deepEqual(await readAs('a'), a);
    assert.deepEqual(await readAs('b'), b);

    // An external update changes the status, but the ticket is still marked urgent.
    await db.exec("update tickets set status = 'resolved', updated_at = now() where id = 1");
    assert.deepEqual(await readAs('a'), { ...a, open: 1, unresolvedUrgent: 1, resolvedLast7Days: 1 });
    assert.deepEqual(await readAs('b'), b);

    await db.exec("update tickets set status = 'open', updated_at = now() where id = 1");
    assert.deepEqual(await readAs('a'), a);
    assert.deepEqual(await readAs('b'), b);
  } finally {
    await db.close();
  }
});
