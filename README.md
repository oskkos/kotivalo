# kotivalo

Kotivalo – Valoa vuokranantajan arkeen.

A mobile-first app for Finnish private landlords: flats, tenancies, income, expenses and receipts in one place, and each owner's tax return figures (form 7H) at year end. See [CONCEPT.md](CONCEPT.md) for the product and technical choices.

## Development

Requires Node 24+ and pnpm (`corepack enable` picks up the pinned version).

```sh
pnpm install
pnpm dev        # http://localhost:3000
pnpm check:changed   # lint, types and tests for the uncommitted changes
pnpm typecheck
pnpm lint
pnpm test
pnpm test:coverage   # Vitest with a coverage report in coverage/ (open coverage/index.html)
pnpm test:e2e   # Playwright; first run: pnpm exec playwright install chromium
pnpm db:migrate:local   # apply database migrations to the local D1
pnpm build
pnpm preview    # serve the built Worker locally
```

The app runs on Cloudflare Workers (TanStack Start + the Cloudflare Vite plugin). Under WSL, run Git and Node from the Linux side: the Git hooks (Lefthook, installed by `pnpm install`) need them.

Every push to `develop` deploys to production on Cloudflare once CI passes.

Emails are not sent locally: they are printed in the dev server's log, so a sign-in code at http://localhost:3000/sign-in can be read there (or from `/api/test/inbox?to=<address>`). To send real email through Resend, copy `.dev.vars.example` to `.dev.vars` and fill it in.

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org), checked by commitlint in a `commit-msg` hook and in CI.

Dependency updates arrive as weekly Renovate PRs (`.github/renovate.json5`); they are merged by hand once CI passes.

## Accessibility

- **Contrast:** `src/theme/theme.test.ts` checks every text colour on its surfaces (4.5:1) and the icons, form field boundaries and the switch's off track (3:1), in the light and the dark scheme.
- **axe:** `pnpm test:e2e e2e/accessibility.spec.ts` scans the main pages, forms and dialogs in both schemes with axe's default rules. A serious or critical finding fails the test; moderate and minor ones are attached to the report (`axe <page>`).
- **What axe can't find:** about a third to a half of the WCAG issues. It doesn't check non-text contrast, focus order, or how a screen reader reads a page.
- **By hand:** when a milestone closes, open an issue from the _Accessibility check_ template (`.github/ISSUE_TEMPLATE/accessibility-check.md`) and walk the main flows with the keyboard, TalkBack and VoiceOver.

## User guide

The guide for landlords is in `docs/guide/` (Finnish, Swedish and English, [Starlight](https://starlight.astro.build)), published at https://ohje.kotivalo.app (Finnish; Swedish and English pages under `/sv/` and `/en/`, with the short addresses https://hjalp.kotivalo.app and https://guide.kotivalo.app redirecting there through the small Worker `kotivalo-guide-redirect`, `docs/guide/wrangler.redirect.jsonc`). It is a script: MDX pages and Playwright capture scripts, and the screenshots are taken from the real app in CI, never committed.

```sh
pnpm guide:capture   # builds the app and takes the screenshots (first run: pnpm exec playwright install chromium)
pnpm guide:dev       # preview the site; a missing screenshot shows a placeholder
pnpm guide:build     # GUIDE_STRICT=1 makes a missing screenshot an error, as in CI
pnpm guide:check     # each page's requirement hashes against the specs
```

The `guide` workflow captures, builds and, after every push to `develop` that touches what the guide shows, deploys the site to its own Worker `kotivalo-guide`. Pages are written with the `generate-user-guides` skill.

## Developer reference

Technical reference pages generated from the code, in English, published at https://dev.kotivalo.app (kept out of search engines with `X-Robots-Tag: noindex` in `docs/developer/public/_headers`): the database schema with its ER diagrams and cascades, every spec requirement and scenario with the tests that cover it, the log events, the routes and server functions, the reason codes with their messages, and the test coverage. Nothing on them is written by hand; the architecture and the rules stay in [CLAUDE.md](CLAUDE.md) and [CONCEPT.md](CONCEPT.md).

```sh
pnpm test:coverage   # optional: the coverage page's input
pnpm docs:generate   # writes the pages from the code (scripts/docs/)
pnpm docs:dev        # preview the site (docs/developer/)
pnpm docs:build
```

The `developer-docs` workflow generates, builds and, after every push to `develop` that touches the pages' inputs, deploys the site to its own Worker `kotivalo-developer`. A [list of all log events](https://dev.kotivalo.app/reference/log-events/) helps when reading production logs.

## Production logs and errors

The Worker writes structured JSON log lines (`src/server/log/log.ts`), and the browser's errors and logs reach the same logs (`POST /api/log`). Every line of a request carries `traceId`, `versionId`, `commit` and, once signed in, `userId`. Lines carry no email addresses or other personal data.

In the Cloudflare dashboard, open **Workers & Pages → kotivalo**:

- **Observability → Logs / Traces:** search by field, e.g. `traceId`, `event` (`authentication.code_email_failed`) or `userId`.
  - When a user reports an error, they see a reference such as `Virhetunnus: 4bf92f35`, the first 8 characters of the trace id. Search for lines whose `traceId` starts with it.
  - `source: client` marks lines from the browser.
- **Issues:** uncaught exceptions, 5xx responses and every `error`-level line, grouped. Turned on in `wrangler.jsonc` (`observability.issues`), because a deploy whose config leaves it out turns Issues off. No notification is set up: Issues automations send to a webhook, a chat or an incident tool, not to email, so look at the Issues page now and then. It covers unexpected errors and email failures (`authentication.code_email_failed`, including the Resend quota).
- **Limits on the free plan:** 200,000 log and trace events a day, kept for 7 days. From 1 December 2026 Cloudflare's Observability pricing applies; check the free allowance then.

Refused requests (`authentication.limit_reached`) are `warn` lines: look for them in the logs when abuse is suspected. Resend's own dashboard shows each email, tagged with `trace_id`.

## When a deploy fails

The `deploy` job (`.github/workflows/ci.yml`) checks production after each deploy:

- **A required secret is missing:** the deploy stops before the new version is live and names the secret. Set it with `wrangler secret put <NAME> --env production` and run the job again.
- **The smoke test finds the new version broken:** the job rolls back to the previous version and stays red. The database keeps the new migrations. Fix the bug in a new PR; running the job again deploys the broken version again.
- **The smoke test can't tell** (no connection, a bot check): nothing is rolled back. Open https://kotivalo.app yourself. By hand, the previous version comes back with `pnpm exec wrangler rollback -c wrangler.jsonc --env production`.

In the last two cases the backup Worker is not deployed; the next deploy does it.

## Backups and restore

Two layers protect production data:

- **D1 Time Travel** (Cloudflare's own): restores the database in place to any minute of the last 7 days on the free plan (30 on Workers Paid). Use it for a bad migration or a bug noticed within a week.
- **The backup Worker** `kotivalo-backup` (`src/server/platform/backup/`, `wrangler.backup.jsonc`, deployed by CI after the app). It's a Worker of its own, so the API token that exports the database is never in the app. It writes into the bucket `kotivalo-backups` (EU jurisdiction):
  - `d1/<YYYY-MM-DD>.sql`: a dump of the database, every day at 01:00 UTC, through the D1 export API. The database serves no queries while the export runs (a few seconds at the current size).
  - `files/<key>`: a copy of every receipt and document, under the same key as in `kotivalo-files`. New files are copied every hour, at most 40 storage operations a run (`FILE_OPS_PER_RUN`), because the free plan allows 50 subrequests a run. A backlog drains over the following hours (`pending` in the log line).
  - `deleted/<key>`: an empty marker, written when a file has left `kotivalo-files`.
  - **Kept 30 days** (`BACKUP_RETENTION_DAYS`): a dump from its day, a deleted file from its marker. So a deletion, including one a user asks for, reaches the backups within 30 days. There are no older backups.

The Worker logs `backup.database_exported` and `backup.files_backed_up` (every hour, also when there was nothing to copy), and `backup.database_failed` or `backup.files_failed` at `error`, which become Issues under **Workers & Pages → kotivalo-backup** (on in `wrangler.backup.jsonc`; no notification, as above). A Cron Trigger that stops running raises nothing, so look at the bucket's newest dump now and then.

### Setting it up (once)

1. The bucket: `pnpm exec wrangler r2 bucket create kotivalo-backups --jurisdiction eu`
2. An API token for the export (**My Profile → API Tokens → Create token → Custom**): permission _Account · D1 · Edit_, for the Kotivalo account only. Store it as the Worker's secret: `pnpm exec wrangler secret put D1_EXPORT_TOKEN -c wrangler.backup.jsonc --env production`
3. CI deploys the Worker (`pnpm backup:deploy --var ACCOUNT_ID:<account id>`). Check the first night's `backup.database_exported` line and the dump in the bucket.

### Restoring the database

Within 7 days, prefer Time Travel: `pnpm exec wrangler d1 time-travel restore kotivalo --env production --timestamp <ISO time>`. Otherwise, from a dump:

1. Download it: `pnpm exec wrangler r2 object get kotivalo-backups/d1/<day>.sql --jurisdiction eu --remote --file dump.sql`
2. Reorder it: `pnpm backup:order-dump dump.sql ordered.sql`. D1 writes the tables in the order the database keeps them, and a table that a migration rebuilt (`user`) comes after the tables that refer to it, so the dump as is fails with `no such table: main.user`. The script puts every `CREATE TABLE` first.
3. Try it locally in an empty database and compare row counts with what you expect: `pnpm exec wrangler d1 execute DB --local --persist-to .wrangler/restore --file ordered.sql --yes`, then `pnpm exec wrangler d1 execute DB --local --persist-to .wrangler/restore --command "select count(*) from properties"`
4. Restore into a new database, not over the running one: `pnpm exec wrangler d1 create kotivalo-restored --jurisdiction eu`, then `pnpm exec wrangler d1 execute kotivalo-restored --remote --file ordered.sql`. Put its `database_id` in `wrangler.jsonc` (`env.production`) and `wrangler.backup.jsonc`, and merge that as a PR, so the deploy switches the app over. The dump holds `d1_migrations`, so later migrations apply as usual.

5. **Erase again the accounts deleted since the dump.** A restore brings back what the dump held, including an account a user has deleted since (account deletion keeps the row, anonymised, and removes its sessions, codes, access and invitations). For each such account run the same writes as the deletion (`anonymiseStatements` in `features/authentication/user.repository.server.ts`, and the flats nobody else has owned): look at the `account.deleted` log lines (Workers Logs keep 7 days; the user id is on each line) for the ids deleted after the dump's day, and anonymise them before the app is switched over.

Tried on 30 November 2026 against a local dump: the dump as is failed as described in step 2, and the reordered one restored every table with the same row counts.

### Restoring files

A file keeps its key: `pnpm exec wrangler r2 object get kotivalo-backups/files/<key> --jurisdiction eu --remote --file file`, then `pnpm exec wrangler r2 object put kotivalo-files/<key> --jurisdiction eu --remote --file file --content-type <type>`. The key and type are in the database (`receipts`, `property_documents`). A whole bucket is faster with an S3 tool such as rclone and an R2 API token.

## Granting Plus by hand

Until payments land (#185), an operator gives a user Kotivalo Plus with one row in `plus_subscriptions`, and takes it away by deleting the row. It takes effect on the user's next request. Replace the address, and run them against production (without `--env production --remote` they change the local database):

```sh
# Grant Plus
pnpm exec wrangler d1 execute kotivalo --env production --remote --command \
  "INSERT OR REPLACE INTO plus_subscriptions (user_id, source, granted_at) SELECT id, 'manual', unixepoch() * 1000 FROM user WHERE email = 'person@example.com'"

# Remove Plus
pnpm exec wrangler d1 execute kotivalo --env production --remote --command \
  "DELETE FROM plus_subscriptions WHERE user_id IN (SELECT id FROM user WHERE email = 'person@example.com')"
```

Check who has Plus: `SELECT u.email, p.granted_at FROM plus_subscriptions p JOIN user u ON u.id = p.user_id`.

## Changing an address by hand

A user who can't open the mailbox of their account's address can't use the app's email change (`/account/email`), which needs a code sent there. They write to support, and an operator changes the address:

1. Ask them to change their display name in the app to a word you give in your reply. It shows they hold a signed-in session. A user whose session has ended can't be told apart from a stranger: refuse the change.
2. Write to the **old** address that a change of the account's address was asked for, and wait 7 days for an objection. A borrowed session passes step 1, so this is what protects the owner.
3. Find the user's id, check that the new address has no account (the first query returns no rows for it), then change the address and remove what is bound to the old one. Replace the addresses and the id, and run them against production (without `--env production --remote` they change the local database):

```sh
pnpm exec wrangler d1 execute kotivalo --env production --remote --command \
  "SELECT id, name FROM user WHERE email IN ('old@example.com', 'new@example.com')"

pnpm exec wrangler d1 execute kotivalo --env production --remote --command \
  "UPDATE user SET email = 'new@example.com', updated_at = unixepoch() * 1000 WHERE id = '<id>' AND NOT EXISTS (SELECT 1 FROM user WHERE email = 'new@example.com'); DELETE FROM session WHERE user_id = '<id>'; DELETE FROM push_subscriptions WHERE user_id = '<id>'; DELETE FROM verification WHERE identifier IN ('sign-in-otp-old@example.com', 'email-verification-otp-old@example.com', 'change-email-otp-old@example.com') OR instr(identifier, '<id>:') > 0"
```

The `UPDATE` changes nothing if the new address has an account. Invitations stay with the address they were sent to, as with the app's change. Tell the user to sign in with the new address.

## Push reminders

Push reminders are signed with a VAPID key pair (RFC 8292). The public key is `VAPID_PUBLIC_KEY` in `wrangler.jsonc`; the private key is a Worker secret in production (the top-level `vars` hold a public pair for local development and tests).

Set the production secret once, before the first deploy that sends push messages:

```sh
pnpm push:keys   # prints VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY
pnpm exec wrangler secret put VAPID_PRIVATE_KEY --env production
```

The public half goes in `env.production.vars.VAPID_PUBLIC_KEY`. Browsers bind each subscription to the public key, so a new pair turns every device's push reminders off: make one only if the private key leaks. Without the secret the push run logs `reminders.push_run_failed` and email reminders go on as before.

**After the first push run** (12:00 Finnish time), read its CPU time in the Cloudflare dashboard (Workers & Pages → `kotivalo` → Metrics, the invocation of the `0 10 * * *` cron). The Free plan allows 10 ms; a run is capped at 20 devices (`PUSH_MESSAGES_PER_RUN`) because encrypting 40 took about 7 ms in tests. Raise the cap if the real time is well below the limit; split the run over another cron if it is near it.

## License

[MIT](LICENSE)
