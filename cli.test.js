import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
test('stdio announces only the expected read-only report', async () => {
  const client = new Client({name:'local-test', version:'1.0.0'});
  const transport = new StdioClientTransport({command:process.execPath, args:[cli,'--stdio'], env:{}});
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(t => t.name), ['get_support_queue_report']);
    assert.equal(tools[0].annotations.readOnlyHint, true);
  } finally { await client.close(); }
});
