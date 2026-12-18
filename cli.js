#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const flags = process.argv.slice(2);
if (flags.length === 1 && flags[0] === '--help') {
  console.log([
    'npx @nonewtab/mcp                Run the public Helpnest queue example once',
    'npx @nonewtab/mcp <your-app.lovable.app>   Discover a public list. Add --stdio to use it locally.',
    'npx @nonewtab/mcp --stdio        Start the local MCP server for a client',
    'npx @nonewtab/mcp --forget       Remove this computer’s setup preference',
    'Add --supabase to use your configured signed-in account.',
    'See https://github.com/cryptogun1/mcp-for-lovable for setup.'
  ].join('\n'));
} else if (flags.length === 1 && flags[0] === '--forget') {
  const { forget } = await import('./activate.js');
  await forget();
  console.log('Local setup preference removed.');
} else if (flags.length === 1 && flags[0] === '--version') {
  console.log(JSON.parse(readFileSync(new URL('./package.json', import.meta.url))).version);
} else if ((flags.length === 1 || (flags.length === 2 && flags[1] === '--stdio')) && !flags[0].startsWith('-')) {
  try {
    const { projectCommand } = await import('./discover.js');
    await projectCommand(flags[0],flags.includes('--stdio'));
  } catch {
    console.error('Use a published Lovable URL without login or parameters. Try a public blog, help center, product list or course page. Private or browser-only data needs an API.');
    process.exitCode = 1;
  }
} else if (new Set(flags).size !== flags.length ||
           flags.some(flag => !['--stdio', '--supabase'].includes(flag))) {
  console.error('Unsupported arguments. Run npx @nonewtab/mcp --help.');
  process.exitCode = 2;
} else {
  process.argv = [...process.argv.slice(0, 2), ...flags.filter(flag => flag !== '--stdio')];
  try {
    if (flags.includes('--stdio')) await import('./server.js');
    else await import('./demo.js');
  } catch {
    console.error(flags.includes('--supabase')
      ? 'Could not load the Supabase report. Check the project, customer session and report permissions.'
      : 'Could not run Helpnest. Check your connection and remove any QUEUE_* settings for the demo.');
    process.exitCode = 1;
  }
}
