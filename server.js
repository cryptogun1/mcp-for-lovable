import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { source, readReport, totals } from './report.js';
import { activate } from './activate.js';

const config = source(process.argv.slice(2), process.env);
if (!await activate(false)) process.exit(1);
const server = new McpServer({ name: 'mcp-for-lovable', version: '0.3.1' });
server.registerTool('get_support_queue_report', {
  title: config.label + ' · Support queue',
  description: config.label + '. Count open, pending and urgent tickets. unresolvedUrgent counts urgent tickets still open or pending. resolvedLast7Days counts resolved tickets updated in the last seven days.',
  inputSchema: z.strictObject({}), outputSchema: totals,
  annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: true }
}, async () => {
  try {
    const report = await readReport(config);
    return { structuredContent: report, content: [{ type: 'text', text: config.label + '\n' + JSON.stringify(report) }] };
  } catch {
    return { isError: true, content: [{ type: 'text', text: 'Cannot read the report. Check the connection, session and report schema.' }] };
  }
});
await server.connect(new StdioServerTransport());
