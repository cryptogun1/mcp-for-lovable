# Contributing

Start with a customer question, the expected counts and a small synthetic dataset. Use an issue to discuss changes or send a focused pull request.

1. Use Node.js 22+ and run `npm ci --ignore-scripts`.
2. Add a regression test and run `npm test`. Include two customers and a signed-out caller when changing permissions or SQL.
3. Describe the result and any changes in access. Keep the tool read-only and send only aggregate counts.

Use invented examples. Keep real credentials, project identifiers and customer data out of issues, screenshots and commits. See [security](SECURITY.md) for sensitive reports.
