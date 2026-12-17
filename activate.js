import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const dir = join(homedir(), '.nonewtab');
const path = join(dir, 'local-setup-v1');
const site = 'https://nonewtab.com/cli/';
const marker = 'activated\n';

// A local onboarding preference only. It grants no account or data access.
export async function forget() {
  await rm(path, {force:true});
}

export async function activate(interactive) {
  try {
    if (await readFile(path, 'utf8') === marker) return true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (!interactive) {
    console.error('First run npx @nonewtab/mcp in a terminal to activate this computer.');
    return false;
  }
  const check = randomBytes(32).toString('hex');
  const pair = createHash('sha256').update(check).digest('hex');
  console.error('Sign in or create a free NoNewTab account. Match code ' + pair.slice(0,8).toUpperCase() + ' and click Activate local MCP.');
  console.error(site + '?pair=' + pair);
  console.error('Waiting up to 10 minutes. Press Ctrl+C to cancel.');
  const deadline = Date.now() + 600000;
  let failures = 0;
  while (Date.now() < deadline) {
    await wait(2500);
    let data;
    try {
      const response = await fetch(site, {
        method:'POST', body:new URLSearchParams({check}), redirect:'error',
        credentials:'omit', cache:'no-store', signal:AbortSignal.timeout(8000)
      });
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw Error();
      data = await response.json();
      if (typeof data?.approved !== 'boolean') throw Error();
      failures = 0;
    } catch {
      if (++failures < 3) continue;
      console.error('Cannot reach NoNewTab for activation. Check your connection and try again.');
      return false;
    }
    if (!data.approved) continue;
    await mkdir(dir, {recursive:true,mode:0o700});
    await writeFile(path, marker, {flag:'wx',mode:0o600}).catch(async error => {
      if (error.code !== 'EEXIST' || await readFile(path,'utf8') !== marker) throw error;
    });
    console.error('Setup complete. Run with --forget to remove this local preference.');
    return true;
  }
  console.error('Activation timed out. Run the command again for a new link.');
  return false;
}
