import { z } from 'zod';

const count = z.number().int().nonnegative();
export const totals = z.strictObject({
  open: count, pending: count, resolvedLast7Days: count,
  urgent: count, unresolvedUrgent: count
});

export function source(args, env) {
  if (!args.length && !env.QUEUE_USER_TOKEN && !env.QUEUE_PROJECT && !env.QUEUE_PUBLIC_KEY) {
    return {
      label: 'Helpnest public demo',
      url: 'https://swiftcare-request-center.lovable.app/api/public/support-queue-report'
    };
  }
  const {QUEUE_PROJECT: ref, QUEUE_PUBLIC_KEY: key, QUEUE_USER_TOKEN: token} = env;
  if (args.length !== 1 || args[0] !== '--supabase' ||
      !/^[a-z0-9]{20}$/.test(ref ?? '') || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key ?? '') ||
      !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token ?? '')) {
    throw new Error('For --supabase set QUEUE_PROJECT, QUEUE_PUBLIC_KEY and QUEUE_USER_TOKEN. See README.');
  }
  // Preflight only. Supabase verifies the signature and applies the table policies.
  let claims;
  try { claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url')); } catch {}
  if (claims?.role !== 'authenticated' || !claims.sub || claims.is_anonymous ||
      claims.iss !== 'https://' + ref + '.supabase.co/auth/v1' ||
      !Number.isFinite(claims.exp) || claims.exp * 1000 <= Date.now()) {
    throw new Error('Sign in with a customer account on this Supabase project and refresh the session.');
  }
  return {
    label: 'Signed-in customer',
    url: 'https://' + ref + '.supabase.co/rest/v1/rpc/nnt_queue_report',
    headers: { apikey: key, Authorization: 'Bearer ' + token }
  };
}

export async function readReport(config, request = fetch) {
  const response = await request(config.url, {
    headers: { Accept: 'application/json', ...config.headers },
    redirect: 'error', signal: AbortSignal.timeout(8000), cache: 'no-store'
  });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Report unavailable');
  }
  const report = totals.parse(await response.json());
  if (report.unresolvedUrgent > Math.min(report.urgent, report.open + report.pending)) {
    throw new Error('Inconsistent totals');
  }
  return report;
}
