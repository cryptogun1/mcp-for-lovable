# MCP for Lovable

**Can I finish this reading list in 45 minutes?** Check a public list in a Lovable app, then decide which report your customers can ask an AI assistant to read.

[Try the reading list in your browser](https://nonewtab.com/lovable/?utm_source=github&utm_medium=organic&utm_campaign=founder_launch&utm_content=reading_list) or run this command with Node.js 22+ and npm.

```sh
npx @nonewtab/mcp https://arc-seed.lovable.app/resources
```

1. On your first run, open the terminal link and sign in or create a free NoNewTab account. Match the eight characters and select **Activate local MCP**. Only approve commands you started.
2. Compare `listedCount` with the [reading list](https://arc-seed.lovable.app/resources). Check whether `totalReadingMinutes` fits your 45 minutes. The total appears only when every item in an article or guide list has a reading time.
3. Replace the address with a public page on your own `*.lovable.app` site. Choose a page with at least two distinct text links of the same kind, such as `/products/blue` and `/products/red`, in the page HTML.

The CLI checks the supplied page and up to two linked list pages on the same site. It counts distinct items on one page. It does not follow pagination. Supported item paths include `/blog`, `/kb`, `/posts`, `/articles`, `/guides`, `/products`, `/courses`, `/events`, `/jobs` and `/recipes`, each followed by a single item slug. Try the list URL directly if the homepage has no link to it. Lists rendered entirely by JavaScript need another data source.

After activation, add `--stdio` after the URL to expose the read-only `get_public_list_summary` tool to a local MCP client. The CLI sends no customer credentials to the website. Publishing a hosted tool and connecting an assistant are separate steps. For private reports, start with [customer permissions](https://nonewtab.com/guides/?topic=supabase-api).

## Try the public demo

**Optional support queue example.** Omit the URL to ask how many urgent tickets still need attention. No model key or credits required.

```sh
npx @nonewtab/mcp
```

If prompted, confirm installation and complete the first-run activation above. The demo starts a local MCP server over stdio, discovers `get_support_queue_report`, calls the [Helpnest demo API](https://swiftcare-request-center.lovable.app/openapi.json) and exits. The five counts include `unresolvedUrgent`, the number of urgent open and pending tickets. It returns no ticket text.

The CLI checks a random pairing code with NoNewTab during setup. It stores a completion flag in `~/.nonewtab/local-setup-v1`. The flag gives no access to accounts or customer data. Run `npx @nonewtab/mcp --forget` to remove it. Subsequent queue reports go directly to Helpnest or your configured Supabase project.

For a desktop MCP client, use `npx` as the command and the following arguments. Review the package before using `--yes` to skip npm's installation prompt.

```json
["--yes", "@nonewtab/mcp", "--stdio"]
```

## Develop locally

```sh
git clone https://github.com/cryptogun1/mcp-for-lovable.git
cd mcp-for-lovable
npm ci --ignore-scripts
node cli.js https://arc-seed.lovable.app/resources
```

Run `node cli.js --help` for available options or `npm run demo` for the optional queue example.

## Connect a signed-in user's Supabase support queue

In a development copy of your project, attach [report.sql](supabase/report.sql) to Lovable and paste this prompt.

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

Want a hosted MCP URL for your customers? [Explore NoNewTab](https://nonewtab.com/lovable/?utm_source=github&utm_medium=organic&utm_campaign=founder_launch&utm_content=reading_list). Hosting, provisioning and OAuth are separate from this local starter.

[MIT license](LICENSE)
