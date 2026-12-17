# MCP for Lovable

**How many urgent tickets still need attention?** Run one read-only MCP tool against a public support queue. Then connect it to a signed-in user's Supabase data.

```text
MCP client  →  get_support_queue_report  →  five counts
                                            open · pending · resolvedLast7Days
                                            urgent · unresolvedUrgent
```

**[Run the live example in your browser →](https://nonewtab.com/lovable/?utm_source=github&utm_medium=readme&utm_campaign=lovable_supabase)** · [Request a report](https://github.com/cryptogun1/mcp-for-lovable/issues/new?title=Report%20idea&body=My%20customer%20asks%3A%20%0AExpected%20answer%20with%20invented%20data%3A%20%0A%0APlease%20omit%20secrets%20and%20personal%20information.)

## Try the public demo

Use Node.js 22+ and npm. The download is public. The first run asks you to sign in or create a free NoNewTab account. No model key or credits required.

```sh
npx @nonewtab/mcp
```

1. Confirm installation if prompted. Open the NoNewTab link printed in your terminal.
2. Sign in and return to the activation tab. Match the eight characters on your screen and select **Activate local MCP**. Only approve commands you started.
3. Return to your terminal. The demo starts a local MCP server over stdio, discovers the tool, calls the [Helpnest demo API](https://swiftcare-request-center.lovable.app/openapi.json) and exits. The five counts include `unresolvedUrgent`, the number of urgent open and pending tickets. It returns no ticket text.

The CLI checks a random pairing code with NoNewTab during setup. It stores a completion flag in `~/.nonewtab/local-setup-v1`. The flag gives no access to accounts or customer data. Run `npx @nonewtab/mcp --forget` to remove it. Subsequent reports go directly to Helpnest or your configured Supabase project.

For a desktop MCP client, use `npx` as the command and the following arguments. Review the package before using `--yes` to skip npm's installation prompt.

```json
["--yes", "@nonewtab/mcp", "--stdio"]
```

## Develop locally

```sh
git clone https://github.com/cryptogun1/mcp-for-lovable.git
cd mcp-for-lovable
npm ci --ignore-scripts
npm run demo
```

Run `node cli.js --help` for available options.

## Bring your own Lovable app

In a development copy of your project, attach [report.sql](report.sql) to Lovable and paste this prompt.

> Find the data behind my support queue. Adapt this read-only report to my schema and status values. Keep the function name and five output fields. Respect the signed-in user's existing workspace permissions. Show me the migration and a two-customer isolation test before applying anything. If you cannot verify access, stop and explain what is missing. Never use an admin key.

1. Review the table and its SELECT policies. The template expects `public.tickets` with `status`, `priority` and `updated_at`. It counts resolved tickets updated in the last seven days. It requires [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security). Check that no policy grants access across customers.
2. Apply the reviewed SQL in your test project. The function uses the caller's permissions. Check two different signed-in accounts with different counts. Confirm signed-out requests fail.
3. Inject these variables through a local secret manager. Keep tokens out of source files, prompts, logs and Git.

| Variable | Value |
| --- | --- |
| `QUEUE_PROJECT` | The 20-character Supabase project ref, not a Lovable editor URL |
| `QUEUE_PUBLIC_KEY` | The project's `sb_publishable_` key |
| `QUEUE_USER_TOKEN` | A short-lived test customer's Supabase access token |

Run `npx @nonewtab/mcp --supabase`. The client uses the standard `https://<ref>.supabase.co` endpoint. If the token expires, sign in again. For a local MCP client append `--supabase` to the stdio arguments above and supply the same environment. Omit the flag and all three variables for the public demo.

**One process represents one user.** Keep this local. Never expose the process as a shared server. Supabase verifies the token and enforces your database policies.

## Help shape the next example

Run `npm test` for offline tests with temporary Postgres data. [Request an example](https://github.com/cryptogun1/mcp-for-lovable/issues) with a customer question and the expected answer using invented data. See [contributing](CONTRIBUTING.md) and [security](SECURITY.md).

Want a hosted MCP URL for your customers? [Explore NoNewTab](https://nonewtab.com/lovable/?utm_source=github&utm_medium=readme&utm_campaign=lovable_supabase). Hosting, provisioning and OAuth are separate from this local starter.

[MIT license](LICENSE)
