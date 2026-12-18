import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
import { source, totals } from './report.js';
import { activate } from './activate.js';

const args = process.argv.slice(2);
const config = source(args, process.env);
if (!await activate(true)) process.exit(1);
const client = new Client({ name: 'queue-check', version: '0.3.1' });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [fileURLToPath(new URL('./server.js', import.meta.url)), ...args],
  env: Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    ['QUEUE_PROJECT', 'QUEUE_PUBLIC_KEY', 'QUEUE_USER_TOKEN'].includes(key)))
});
try {
  await client.connect(transport);
  const { tools } = await client.listTools();
  if (tools.length !== 1 || tools[0].name !== 'get_support_queue_report') throw new Error('Unexpected tool list');
  const result = await client.callTool({ name: tools[0].name, arguments: {} });
  if (result.isError) throw new Error(result.content[0].text);
  const data = totals.parse(result.structuredContent);
  console.log(config.label + ' · ' + tools[0].name);
  console.log('How many urgent tickets still need attention? ' + data.unresolvedUrgent);
  console.table(data);
} finally {
  await client.close();
}
