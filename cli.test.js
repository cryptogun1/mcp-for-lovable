import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const cli = fileURLToPath(new URL('./cli.js', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], {
  encoding: 'utf8', env: { QUEUE_USER_TOKEN: 'fixture-secret' }, timeout: 10000
});
test('CLI help and version work offline', () => {
  assert.match(run('--help').stdout, /--stdio/);
  assert.equal(run('--version').stdout.trim(), JSON.parse(readFileSync(new URL('./package.json', import.meta.url))).version);
});
test('unexpected arguments and partial credentials stop without printing secrets', () => {
  for (const flags of [[], ['--supabase'], ['--stdio','--supabase'], ['--typo'], ['--stdio','--stdio']]) {
    const result = run(...flags);
    assert.ok(result.status > 0);
    assert.equal(result.stdout, '');
    assert.doesNotMatch(result.stderr, /fixture-secret/);
  }
});
test('stdio requires setup, then announces only the expected read-only report', async t => {
  const home = mkdtempSync(join(tmpdir(),'nnt-cli-'));
  t.after(()=>rmSync(home,{recursive:true,force:true}));
  const env = {HOME:home,USERPROFILE:home};
  const first = spawnSync(process.execPath, [cli,'--stdio'], {env,encoding:'utf8',timeout:5000});
  assert.equal(first.status, 1);
  assert.equal(first.stdout,'');
  assert.match(first.stderr, /activate this computer/);
  const url = 'https://arc-seed.lovable.app/resources';
  const publicList = spawnSync(process.execPath, [cli,url,'--stdio'], {env,encoding:'utf8',timeout:5000});
  assert.equal(publicList.status, 1);
  assert.match(publicList.stderr, /activate this computer/);
  mkdirSync(join(home,'.nonewtab'));
  writeFileSync(join(home,'.nonewtab','local-setup-v1'),'activated\n');
  const client = new Client({name:'local-test', version:'1.0.0'});
  const transport = new StdioClientTransport({command:process.execPath, args:[cli,'--stdio'], env});
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(t => t.name), ['get_support_queue_report']);
    assert.equal(tools[0].annotations.readOnlyHint, true);
  } finally { await client.close(); }
  const listClient = new Client({name:'list-test', version:'1.0.0'});
  try {
    await listClient.connect(new StdioClientTransport({command:process.execPath, args:[cli,url,'--stdio'], env}));
    const { tools } = await listClient.listTools();
    assert.deepEqual(tools.map(t => t.name), ['get_public_list_summary']);
    assert.equal(tools[0].annotations.readOnlyHint, true);
  } finally { await listClient.close(); }
  assert.equal(spawnSync(process.execPath,[cli,'--forget'],{env}).status,0);
  assert.equal(spawnSync(process.execPath,[cli,'--stdio'],{env,timeout:5000}).status,1);
});
