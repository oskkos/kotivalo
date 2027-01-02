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

Technical reference pages generated from the code, in English, published at https://dev.kotivalo.app (kept out of search engines with `X-Robots-Tag: noindex` in `docs/developer/public/_headers`): the database schema with its ER diagrams and cascades, every spec requirement and scenario with the tests that cover it, the log events, the routes and server functions, the reason codes with their messages, the test coverage, the size and growth of the code from the Git history, and how sure the term bank is of its translations. Nothing on them is written by hand; the architecture and the rules stay in [CLAUDE.md](CLAUDE.md) and [CONCEPT.md](CONCEPT.md).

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
- **Issues:** uncaught exceptions, 5xx responses and every `error`-level line, grouped. Turned on in `wrangler.jsonc` (`observability.issues`), because a deploy whose config leaves it out turns Issues off. Issues itself sends no notification; the monitor does ("Alerts", below). It covers unexpected errors and email failures (`authentication.code_email_failed`, including the Resend quota).
- **Limits on the free plan:** 200,000 log and trace events a day, kept for 7 days. From 1 December 2026 Cloudflare's Observability pricing applies; check the free allowance then.

Refused requests (`authentication.limit_reached`) are `warn` lines: look for them in the logs when abuse is suspected. Resend's own dashboard shows each email, tagged with `trace_id`.

## Alerts

A scheduled workflow, `.github/workflows/monitor.yml` (`node scripts/monitor.ts`, code in `scripts/monitor/`), checks production every hour at :17 from outside Cloudflare:

- **The site:** `https://kotivalo.app/` and `/sign-in` answer 200, or once more after 30 seconds. A Cloudflare bot check counts as a check that cannot run, not as the site being down.
- **Errors:** `error` lines and failed invocations (an outcome other than `ok` and `canceled`) of `kotivalo` and `kotivalo-backup` in the last 24 hours, counted per Worker and event through the Workers Observability query API. The browser's errors count too, but since anyone can send them to `/api/log`, only `app.uncaught_error`, `app.unhandled_rejection` and `app.render_error` are named (`BROWSER_ERRORS` in `scripts/monitor/checks.ts`) and every other browser event is one row, `(browser: other event)`; its names are in the dashboard. The runtime's own `Network connection lost.` of a request, which has no event, is left out: a bot that hung up. Only counts are read, never the lines.
- **The scheduled jobs:** each job's completion line within its window: `privacy.expired_data_deleted`, `reminders.run_completed` and `reminders.push_run_completed` within 26 hours, `backup.files_backed_up` within 3 hours. A new scheduled job gets a completion line and an entry in `JOBS` (`scripts/monitor/checks.ts`).
- **The database backup:** the newest `d1/<date>.sql` in `kotivalo-backups` is under 26 hours old and not empty (listed through R2's S3 API).

Each kind of failure has **one issue** labelled `alert`, found by the marker `<!-- alert:<kind> -->` in its body. A new failure opens it; while it lasts, the hourly run only edits the body (no comment, so no notification); a passing check comments and closes it. The errors issue closes after 24 hours without an error. A check that cannot run (the token refused, the API down, a bot check) opens an issue of its own, "the monitor cannot check …", and leaves that check's issue as it was. Issues hold only names, counts, statuses, dump keys and times, because the repository is public.

**The notification** is the failed run. A run fails when it opened an issue or when a new Worker and event pair joined the open errors issue, and GitHub emails a failed scheduled run to the workflow's author, or to whoever last enabled the workflow again (enabling it moves the emails to them). GitHub disables a schedule after 60 days without activity in a public repository; Renovate's weekly PRs keep it active. Nothing alerts if GitHub stops running it, so the Actions tab's last Monitor run is worth a glance now and then.

**The guidance check:** a separate workflow, `tax-guidance.yml`, fails when the Tax Administration has changed the guidance the tax help answers from ("Tax help", below). It opens no issue.

**Trying an alert:** Actions → Monitor → Run workflow, with `simulate` set to a check (`site`, `errors`, `database-backup` or a job). That check fails, marked as simulated, so the issue, the failed run and the email happen for real; the next run without the input closes the issue.

**Running it locally:** `MONITOR_CLOUDFLARE_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… GITHUB_TOKEN=… GITHUB_REPOSITORY=oskkos/kotivalo node scripts/monitor.ts` opens and closes real issues, so prefer the workflow. Its tests: `pnpm test scripts/monitor`.

### The token (once)

The repository secret `MONITOR_CLOUDFLARE_TOKEN` (Settings → Secrets and variables → Actions; not the `production` environment, so the monitor waits for no approval). Create it in Cloudflare under **Manage Account → Account API Tokens → Create Token → Custom token** (an account token, not a user token: the monitor reads its id from the account's `tokens/verify`), for the Kotivalo account only, with exactly:

- **Workers → Workers Observability Read**, for the whole account (one Worker is not enough: the query API is the account's, and the monitor reads both Workers)
- **R2 → Workers R2 Storage Bucket Item Read**, limited to the bucket `kotivalo-backups` (EU jurisdiction), so it cannot read the users' files in `kotivalo-files`

A token limited to one bucket can list it only through R2's S3 API (Cloudflare's REST listing answers 403 without the account's R2 read), so the monitor signs an S3 request with keys derived from the same token: its id is the access key and the SHA-256 of its value the secret. It can change nothing. `CLOUDFLARE_ACCOUNT_ID` is already a repository secret. Also create the label `alert` once (Issues → Labels). An expired or wrongly scoped token shows as "the monitor cannot check …" with status 401 or 403.

## When a deploy fails

The `deploy` job (`.github/workflows/ci.yml`) checks production after each deploy:

- **A required secret is missing:** the deploy stops before the new version is live and names the secret. Set it with `wrangler secret put <NAME> --env production` and run the job again.
- **The smoke test finds the new version broken:** the job rolls back to the version that ran before the deploy (up to three tries, and it checks that the version changed: `scripts/roll-back.ts`) and stays red. If the rollback itself fails, do it by hand as below. The database keeps the new migrations. Fix the bug in a new PR; running the job again deploys the broken version again.
- **The smoke test can't tell** (no connection, a bot check): nothing is rolled back. Open https://kotivalo.app yourself. By hand, the previous version comes back with `pnpm exec wrangler rollback -c wrangler.jsonc --env production`. Check it with `pnpm exec wrangler deployments status -c wrangler.jsonc --env production`: if the command failed on the network, run it again with the version's id (`wrangler deployments list` shows them), because without an id Wrangler chooses the version itself, and a second run may not choose the same one.

In the last two cases the backup Worker is not deployed; the next deploy does it.

## Staging

`staging.kotivalo.app` is a second deployment for trying a change on a phone before it is merged (#264). It shares nothing with production: its own Worker (`kotivalo-staging`), database, bucket, secrets and push keys (`env.staging` in `wrangler.jsonc`), no scheduled jobs and no real email. A band at the top of every page names the pull request and the commit.

**When it deploys** (`.github/workflows/staging.yml`): on every push to a pull request that is ready for review, but not for a draft, Renovate or a fork (`scripts/staging/decide.ts`). A branch is deployed by hand with **Actions → Staging → Run workflow**. There is one staging, so the latest push wins, and `develop` is never deployed there. The pull request shows the deployment with its address.

**Every deploy starts the data over.** The workflow fills in the user guide's demo accounts through the app's forms against a local database, drops every table on staging and imports the result. Anything entered on staging is lost at the next deploy, and so is the sign-in. If a deploy fails or is cancelled halfway, run the workflow again.

**Signing in:**

1. Open https://staging.kotivalo.app and pass Cloudflare Access with the code it emails to the owner's address.
2. Enter a demo address on the sign-in page: `annika.kotivalo.<fi|sv|en>@example.com` has the flats and Plus, `oskari.kotivalo.<fi|sv|en>@example.com` is the co-owner. Any other address makes a new account.
3. Read the sign-in code at https://staging.kotivalo.app/api/test/outbox, where the 20 latest emails are kept instead of being sent.

**Plus and reminders** go through the test hooks, which are open on staging. They take a `POST`, so call them from the browser's console on a staging page, where Access has let you in:

```js
await fetch('/api/test/plus?email=person@example.com', { method: 'POST' }) // &plus=false takes it away
await fetch('/api/test/reminders?email=person@example.com&today=2027-01-06', {
  method: 'POST',
}) // &channel=push for push
```

Reminder emails go to the outbox; push reminders are really sent to the devices that turned them on.

**The free plan is shared with production**: D1 allows the account 100,000 rows written a day. The demo data has about 320 rows, and a deploy refuses more than `SEED_ROW_BUDGET` (`scripts/staging/database.ts`).

### Setting it up (once)

1. The database and the bucket, both in the EU: `pnpm exec wrangler d1 create kotivalo-staging --jurisdiction eu` (its id goes in `env.staging`) and `pnpm exec wrangler r2 bucket create kotivalo-staging-files --jurisdiction eu`.
2. The bucket's lifecycle rule, which removes the files of earlier deploys after 30 days: `pnpm exec wrangler r2 bucket lifecycle add kotivalo-staging-files expire-30-days --expire-days 30 --jurisdiction eu`
3. The secrets, each with a value of its own, not production's: `pnpm exec wrangler secret put BETTER_AUTH_SECRET -c wrangler.jsonc --env staging` (for example `openssl rand -base64 32`) and `VAPID_PRIVATE_KEY` the same way (from `pnpm push:keys`; the public half goes in `env.staging.vars`).
4. Cloudflare Access: in **Zero Trust** (Free plan; Cloudflare asks for a payment method) add a self-hosted application for `staging.kotivalo.app` with one policy, _Allow_ the owner's email address, and one-time PIN as the login method. Put the team domain (`<team>.cloudflareaccess.com`) and the application's audience tag (AUD) in `env.staging.vars` as `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`. The Worker checks Access's token itself, so without Access, or with wrong values here, staging answers 403 to everyone.
5. An API token for the workflow, an **account API token** (**Manage account → Settings → Account API tokens → Create token → Start from scratch**; a user token can't be limited this way), with four policies: _Specified Workers_ `kotivalo-staging`: _Individual Workers · Editor_; _R2 Buckets_ `kotivalo-staging-files`: _Workers R2 Storage Bucket Item · Edit_; _Specified Domains_ `kotivalo.app`: _Workers Routes · Edit_; _Entire Account_: _D1 · Edit_. The Worker must exist first, which setting its secrets (step 3) sees to. Store it as `CLOUDFLARE_STAGING_TOKEN` in a GitHub environment named `staging` (Settings → Environments). It can't deploy production's Worker or reach production's files or the backups, but Cloudflare can't limit D1 to one database or routes to one address, so it could still change production's database and move its address: that is why it is only in that environment and only the last job's steps that call Cloudflare get it.

## Demo

`demo.kotivalo.app` is the open demo (#333; openspec: public-demo): anyone looks at Kotivalo as one of two made-up people, without an account, and nothing is saved. It shares nothing with production: its own Worker (`kotivalo-demo`), database and bucket (`env.demo` in `wrangler.jsonc`), no secrets, no scheduled jobs and no outside service.

**The data starts over every night** (`.github/workflows/demo.yml`, 03:17 or 04:17 in Finland): the workflow fills in the demo's data through the app's forms against an empty local database (`pnpm demo:fill`), drops every table of the demo's database, imports the data, copies its files, deploys `develop`'s latest commit and checks that the pages answer from it, and that a flat's documents page opens as Annika. To run it by hand: **Actions → Demo → Run workflow**. GitHub stops a scheduled workflow after 60 days without activity in the repository, after an email; the data's months then go stale.

**What is counted:** the Workers Logs of `kotivalo-demo` have `demo.entered` (role, language, first choice or a change) and `demo.change_refused` (function, role). Read them as production's ("Production logs and errors"), with the demo Worker chosen.

**If the demo eats the Free plan's requests** (the account's 100,000 a day are shared with production, and the demo's limit of 120 a minute is per address): remove the custom domain `demo.kotivalo.app` from the Worker in the Cloudflare dashboard, and disable the Demo workflow, which would add it back.

### Setting it up (once)

1. The database and the bucket, both in the EU: `pnpm exec wrangler d1 create kotivalo-demo --jurisdiction eu` (its id goes in `env.demo`) and `pnpm exec wrangler r2 bucket create kotivalo-demo-files --jurisdiction eu`.
2. The bucket's lifecycle rule: `pnpm exec wrangler r2 bucket lifecycle add kotivalo-demo-files expire-30-days --expire-days 30 --jurisdiction eu`
3. An **account API token** for the workflow, as staging's (above) but for _Specified Workers_ `kotivalo-demo` and _R2 Buckets_ `kotivalo-demo-files`. The Worker must exist before the token can name it, so the first deploy of an empty Worker comes first. Store it as `CLOUDFLARE_DEMO_TOKEN` in a GitHub environment named `demo`, limited to the branch `develop`. Like staging's token it could still change production's database (D1 can't be limited to one), which is why only the steps that call Cloudflare get it.

## Backups and restore

Two layers protect production data:

- **D1 Time Travel** (Cloudflare's own): restores the database in place to any minute of the last 7 days on the free plan (30 on Workers Paid). Use it for a bad migration or a bug noticed within a week.
- **The backup Worker** `kotivalo-backup` (`src/server/platform/backup/`, `wrangler.backup.jsonc`, deployed by CI after the app). It's a Worker of its own, so the API token that exports the database is never in the app. It writes into the bucket `kotivalo-backups` (EU jurisdiction):
  - `d1/<YYYY-MM-DD>.sql`: a dump of the database, every day at 01:00 UTC, through the D1 export API. The database serves no queries while the export runs (a few seconds at the current size).
  - `files/<key>`: a copy of every receipt and document, under the same key as in `kotivalo-files`. New files are copied every hour, at most 40 storage operations a run (`FILE_OPS_PER_RUN`), because the free plan allows 50 subrequests a run. A backlog drains over the following hours (`pending` in the log line).
  - `deleted/<key>`: an empty marker, written when a file has left `kotivalo-files`.
  - **Kept 30 days** (`BACKUP_RETENTION_DAYS`): a dump from its day, a deleted file from its marker. So a deletion, including one a user asks for, reaches the backups within 30 days. There are no older backups.

The Worker logs `backup.database_exported` and `backup.files_backed_up` (every hour, also when there was nothing to copy), and `backup.database_failed` or `backup.files_failed` at `error`, which become Issues under **Workers & Pages → kotivalo-backup** (on in `wrangler.backup.jsonc`). The monitor alerts when the newest dump is missing, old or empty, and when the hourly line stops ("Alerts").

### Setting it up (once)

1. The bucket: `pnpm exec wrangler r2 bucket create kotivalo-backups --jurisdiction eu`
2. An API token for the export (**My Profile → API Tokens → Create token → Custom**): permission _Account · D1 · Edit_, for the Kotivalo account only. Store it as the Worker's secret: `pnpm exec wrangler secret put D1_EXPORT_TOKEN -c wrangler.backup.jsonc --env production`
3. CI deploys the Worker (`pnpm backup:deploy --var ACCOUNT_ID:<account id>`). Check the first night's `backup.database_exported` line and the dump in the bucket.

### Restoring the database

Within 7 days, prefer Time Travel. First write down the current state's bookmark, so that a wrong time can be undone: `pnpm exec wrangler d1 time-travel info kotivalo --env production`. Then `pnpm exec wrangler d1 time-travel restore kotivalo --env production --timestamp <ISO time>`, which overwrites the running database (run from a script, it doesn't ask first); `--bookmark <bookmark>` in place of the time takes it back. Otherwise, from a dump:

1. Download it: `pnpm exec wrangler r2 object get kotivalo-backups/d1/<day>.sql --jurisdiction eu --remote --file dump.sql`
2. Reorder it: `pnpm backup:order-dump dump.sql ordered.sql`. D1 writes the tables in the order the database keeps them, and a table that a migration rebuilt (`user`) comes after the tables that refer to it, so the dump as is fails with `no such table: main.user`. The script puts every `CREATE TABLE` first.
3. Try it locally in an empty database and compare row counts with what you expect: `pnpm exec wrangler d1 execute DB --local --persist-to .wrangler/restore --file ordered.sql --yes`, then `pnpm exec wrangler d1 execute DB --local --persist-to .wrangler/restore --command "select count(*) from properties"`
4. Restore into a new database, not over the running one: `pnpm exec wrangler d1 create kotivalo-restored --jurisdiction eu`, then `pnpm exec wrangler d1 execute kotivalo-restored --remote --file ordered.sql`. Put its `database_id` in `wrangler.jsonc` (`env.production`) and `wrangler.backup.jsonc`, and merge that as a PR, so the deploy switches the app over. The dump holds `d1_migrations`, so later migrations apply as usual.

5. **Erase again the accounts deleted since the dump.** A restore brings back what the dump held, including an account a user has deleted since (account deletion keeps the row, anonymised, and removes its sessions, codes, access and invitations). For each such account run the same writes as the deletion (`anonymiseStatements` in `features/authentication/user.repository.server.ts`, and the flats nobody else has owned): look at the `account.deleted` log lines (Workers Logs keep 7 days; the user id is on each line) for the ids deleted after the dump's day, and anonymise them before the app is switched over.

Tried on 30 November 2026 against a local dump: the dump as is failed as described in step 2, and the reordered one restored every table with the same row counts.

### The restore drill

Done on 23 December 2026 (#263), against Cloudflare. A backup is only known to work once it has been restored, so repeat it twice a year, and after a change to the backup Worker or `backup:order-dump`.

| Step                                                                    | Time        | Result                                                                                  |
| ----------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------- |
| Roll the Worker back one version (staging)                              | 6 s         | the page showed the previous version                                                    |
| Time Travel to an earlier time, and forward with the bookmark (staging) | 4 s and 3 s | the data changed and came back                                                          |
| Download the day's dump of production                                   | 2 s         | 248 KB                                                                                  |
| Create a database and import the ordered dump                           | 2 s and 4 s | 798 rows, 2,936 rows written of the day's 100,000                                       |
| Compare with production                                                 |             | same tables, indexes, migrations and row counts, but for a session that had ended since |
| Fetch a file from the backup                                            | 2 s         | byte for byte production's; there was only one file                                     |
| Run the app on the restored database                                    |             | signed in, and the data matched production's                                            |

Two of the commands failed once with `fetch failed` and worked when run again, so check the result of each. Not tried: restoring a whole bucket of files, and switching production over to a restored database.

How to repeat it without touching production: restore into a new database (steps 1–4 above, with the name `kotivalo-restore-drill`), then, in a separate git worktree, give the top level's `d1_databases` in `wrangler.jsonc` its name, its `database_id` and `"remote": true`, and run `pnpm build` and `pnpm exec vite preview --host 127.0.0.1`. The top level keeps emails and pushes on the computer; the sign-in code is at `/api/test/inbox?to=<address>`. The dump holds users' data: afterwards delete the database, the worktree and the downloads.

### Restoring files

A file keeps its key: `pnpm exec wrangler r2 object get kotivalo-backups/files/<key> --jurisdiction eu --remote --file file`, then `pnpm exec wrangler r2 object put kotivalo-files/<key> --jurisdiction eu --remote --file file --content-type <type>`. The key and type are in the database (`receipts`, `property_documents`). A whole bucket is faster with an S3 tool such as rclone and an R2 API token.

## Reading the funnel

`pnpm funnel` shows how far the accounts created in each of the twelve latest months get (#272): how many gave a display name, have a flat, added a tenancy, recorded a rent payment or an entry, and hold Kotivalo Plus, each also as a share of the row's accounts, with the accounts that came by an invitation on a row of their own and the deleted accounts apart. It runs one read query (`scripts/funnel/query.ts`) against the production database through Wrangler, so only counts leave it: no ids, names, addresses or amounts. Nothing is stored or logged, and it needs no change to the privacy notice.

It needs a Cloudflare sign-in (`pnpm exec wrangler login`) or `CLOUDFLARE_API_TOKEN`. A token limited to _D1: Read_ on the account is enough, and keeps the script from being able to change anything. A failed run prints Wrangler's message and no table.

What the numbers show and don't: a step counts what the account has _now_ (a flat that was deleted, or a Plus that ended, no longer counts), the month is the UTC month of the account's creation, and an account counts as invited when its earliest flat is one that someone else had before it. With a few dozen accounts a month the percentages are noise: read the counts first. They don't show where in a form people leave, or what they did before signing up.

## Granting Plus by hand

An operator can give a user Kotivalo Plus without a payment, for a limited time or until further notice. It takes effect on the user's next request.

**For a limited time**, such as a tester's trial, once the tester has made an account. Replace the address (in lower case) and the `30` days:

```sh
pnpm exec wrangler d1 execute kotivalo --env production --remote --command \
  "INSERT INTO plus_subscriptions (user_id, source, granted_at, expires_at) SELECT id, 'manual', unixepoch() * 1000, (unixepoch() + 30 * 86400) * 1000 FROM user WHERE email = 'person@example.com' ON CONFLICT (user_id) DO UPDATE SET expires_at = excluded.expires_at WHERE source = 'manual' RETURNING date(expires_at / 1000, 'unixepoch') AS ends"
```

It prints the date the grant ends; tell it to the user, because the app doesn't show it. No row means that nothing was granted: no account has the address, or its Plus is paid. The daily cleanup (03:00 UTC) ends the grant on its first run after that, and nothing the user has entered is deleted: they are on the free tier again. Running it again starts the days again from now, and gives an end to a grant that had none, so don't run it for a paying user who also has one. While a grant is on, the user can't buy Plus.

**Until further notice** it is one row in `plus_subscriptions` whose `source` is `manual` and `expires_at` is null, and deleting the row takes Plus away, also before a limited grant's end. A paid subscription ("Payments") has the source `stripe` and is never granted or removed here: the next reading from Stripe would put it back. Granting this way to someone who already pays makes the row theirs for good, also after the subscription ends, so check first who has Plus. Replace the address, and run them against production (without `--env production --remote` they change the local database):

```sh
# Grant Plus without an end
pnpm exec wrangler d1 execute kotivalo --env production --remote --command \
  "INSERT OR REPLACE INTO plus_subscriptions (user_id, source, granted_at) SELECT id, 'manual', unixepoch() * 1000 FROM user WHERE email = 'person@example.com'"

# Remove Plus
pnpm exec wrangler d1 execute kotivalo --env production --remote --command \
  "DELETE FROM plus_subscriptions WHERE source = 'manual' AND user_id IN (SELECT id FROM user WHERE email = 'person@example.com')"
```

Check who has Plus: `SELECT u.email, p.source, p.granted_at, p.expires_at FROM plus_subscriptions p JOIN user u ON u.id = p.user_id`.

## Payments

Kotivalo Plus is bought through Stripe Checkout and managed in Stripe's customer portal (openspec: `plus-subscription`). The Worker calls Stripe with `fetch`; there is no SDK. Two settings in `wrangler.jsonc` decide what is possible. `PAYMENTS` picks the provider, as `EMAIL_TRANSPORT` does:

| `PAYMENTS` | Where                 | What it does                                                                  |
| ---------- | --------------------- | ----------------------------------------------------------------------------- |
| `off`      | the demo              | No provider: no purchase page, no call to Stripe, and the webhook answers 404 |
| `fake`     | local runs, tests, CI | A provider in memory; its payment page is `/api/test/payments`; no network    |
| `stripe`   | production, staging   | Stripe: **live mode** in production, **test mode** on staging                 |

`PLUS_SALES` (`open` or `closed`) says whether a **new purchase** can be started; it is `open` locally, on staging and in production, and `closed` in the demo. With `closed` and a provider there is no purchase page and no button, but subscribers still manage, end, renew and withdraw, Plus still follows their subscription, and a payment page opened before the closing can still be paid (up to 24 hours).

- **To stop selling**, set `PLUS_SALES` to `closed`. Don't turn `PAYMENTS` off while anyone has a subscription: that also stops their events, managing and withdrawing.
- **To open selling** in a new environment or account, two pull requests, in this order, because every merge deploys (production was opened this way in January 2027). First the connecting one: `PAYMENTS` `stripe` with its secrets and product, keeping `PLUS_SALES` `closed`. No customer is created and no personal data goes to Stripe; it shows that the deploy accepts the settings and that the webhook accepts Stripe's signature (an event sent from the Dashboard is answered 200). Then check the account with `pnpm stripe:check`, and only after it the one that sets `PLUS_SALES` to `open`. If that deploy fails and rolls back, production is at the first: nothing is for sale, and someone who managed to pay is still followed.

No purchase is made with a real card to try the live account: Stripe's services agreement prohibits testing in live mode with real payment method details (Stripe's testing documentation, read 2027-01-01). Paying, the customer portal and the refund are tried in the sandbox, with a restricted key that has the same permissions, and the first real order is followed by hand ("Following the first orders").

`STRIPE_PRODUCT_ID` is the Stripe product the prices belong to; the amounts themselves are in `src/lib/plus-price.ts`. The secrets are `STRIPE_SECRET_KEY` (required in production and on staging) and `STRIPE_WEBHOOK_SECRET` (only where webhooks arrive, so in production). A live key (`sk_live_`, `rk_live_`) is refused outside production, and a test key in it; the error names the variable, never the value. `src/wrangler-config.test.ts` checks production’s settings: `PAYMENTS` `stripe` needs Stripe’s secrets and the product, and `PLUS_SALES` `open` also the privacy notice naming Stripe, the terms having the terms of sale, and the seller's address and phone number.

The seller's address and phone number are the Worker secrets `SELLER_ADDRESS` and `SELLER_PHONE` in production (`src/lib/seller.ts`). They are public on the purchase page, in the terms and in the order confirmation, but this repository is public too, and an address in it would stay in its history. To change one, set it again; it shows at once, with no deploy:

```sh
pnpm exec wrangler secret put SELLER_ADDRESS --env production
pnpm exec wrangler secret put SELLER_PHONE --env production
```

Local runs and staging have made-up ones in `wrangler.jsonc`; the demo has none.

### Setting up Stripe's test mode (once)

1. In the Stripe Dashboard, make an account and a sandbox of its own, _Kotivalo staging_ (Sandboxes; the ready-made _Test mode_ is left alone). It needs no business verification. Do the rest inside the sandbox.
2. Make a product, _Kotivalo Plus_. Put its id (`prod_…`) in `env.staging.vars.STRIPE_PRODUCT_ID`.
3. Settings → Billing → Customer portal: let customers update their payment method and see their invoices; let them cancel subscriptions **at the end of the billing period**; do not let them switch plans (changing between the monthly and the yearly price is not offered). Save.
4. Settings → Billing → Subscriptions and emails: after the retries of a failed payment, **cancel the subscription**. Without it a customer who can't pay keeps Plus.
5. Settings → Payment methods: turn **Google Pay** and **Apple Pay** on. The purchase page promises both, and the payment page leaves out one that is off without an error (Google Pay was off in the sandbox, 2027-01-01).
6. Developers → API keys: make a restricted or secret test key, and set it as staging's secret. Do it before the pull request is marked ready, or staging's deploy fails (it lists the secret as required):

```sh
pnpm exec wrangler secret put STRIPE_SECRET_KEY --env staging
```

Staging sits behind Cloudflare Access, so Stripe's servers can't send it webhooks. The app reads the subscription itself when the user returns from Stripe's pages, so buying and managing work there without them.

### Setting up the live account (once)

In the Stripe Dashboard, outside any sandbox:

1. Activate the account with the business details. Set the public business details, which the payment page and the receipts show: the name, the website `https://kotivalo.app` and the support email `tuki@kotivalo.app`.
2. Make the product, _Kotivalo Plus_. Its id (`prod_…`) goes in `env.production.vars.STRIPE_PRODUCT_ID` in the connecting pull request.
3. The customer portal, the failed payments' retries, and Google Pay and Apple Pay: as in steps 3–5 of the test mode above.
4. Settings → Customer emails: send receipts for successful payments and for refunds. Look at a receipt in the sandbox first: what it says about the seller's address and value added tax is set in the invoice settings.
5. Developers → Webhooks: add the endpoint `https://kotivalo.app/api/stripe/webhook` with the five events of "The webhook's events".
6. Developers → API keys: make a **restricted** key with the permissions below.
7. Set both secrets, the key and the endpoint's signing secret, before the connecting pull request is merged:

```sh
pnpm exec wrangler secret put STRIPE_SECRET_KEY --env production
pnpm exec wrangler secret put STRIPE_WEBHOOK_SECRET --env production
```

### The restricted key's permissions

Listed from the calls the code makes. Tried in the sandbox with a restricted key on 2027-01-01 by `pnpm stripe:check`: customers, the payment page and closing it, and reading the product, the portal's settings and the webhook endpoints; and on staging by hand: buying, managing and ending a subscription, and withdrawing with the refund. Stripe's answer to a refused call names the permission that is missing.

| Resource                      | Permission | Used for                                   |
| ----------------------------- | ---------- | ------------------------------------------ |
| Customers                     | write      | buying, a changed email address, the check |
| Checkout Sessions             | write      | the payment page and closing old ones      |
| Customer portal               | write      | managing and ending; the check reads it    |
| Subscriptions                 | write      | reading and ending                         |
| Invoices and invoice payments | read       | finding the payment to refund              |
| Charges and Refunds           | write      | the refund of a withdrawal                 |
| Products                      | read       | the check                                  |
| Webhook Endpoints             | read       | the check                                  |

The check also reads the account's own details (`GET /v1/account`), which needs _Accounts_ read (`connected_account_read`). The app itself never does, so the permission is only for the check: without it the check reports the account as not read and fails, and the public business details are looked at on the payment page.

### Checking the account without paying

```sh
STRIPE_SECRET_KEY=rk_live_… pnpm stripe:check <your email address>
```

It reads the account, the product, the portal's settings and the webhook endpoint and names what is wrong, then prints a payment page in each language, made the way the app makes them. Look at the order button, the price and the payment methods, on a phone also Apple Pay and Google Pay, and **don't pay**. Enter closes the pages and deletes the customers it made. The retries of step 4 can't be read, so look at them in the Dashboard. With a test key it checks the sandbox, which has no webhook endpoint. Keep the key out of the shell's history (a leading space, where the shell ignores such lines) and out of files.

### Following the first orders

Until a yearly and a monthly order have each gone through, watch Stripe's payment emails. For the first order also look at the logs: `POST /api/stripe/webhook` answered 200, the order confirmation was sent, and the buyer has Plus. If something is wrong, set `PLUS_SALES` to `closed` in a pull request (about 15 minutes to production).

### Refunding unused time

The terms of sale give back the price of the unused time when the buyer cancels for the reasons they name, when Kotivalo or Kotivalo Plus is closed down, and when the operator closes the account. It is made by hand: in the Stripe Dashboard, open the subscription, refund the unused share of its latest payment (the price × the days left ÷ the days of the period) and cancel the subscription **immediately** without a prorated credit. Its webhook takes Plus away.

### Finishing a failed refund

`plus.withdrawal_refund_failed` in the logs (and its alert issue) means that a user withdrew from the purchase, but the refund didn't go through: Stripe couldn't be reached, refused it, or showed no payment the app can refund. The notice counts from the moment it was sent, the user has its confirmation, and they have been told that the refund follows. The line has the `subscriptionId`; finish it the same day:

1. In the Stripe Dashboard, open the subscription by its id. Refund its payment **in full**, unless it already shows as refunded.
2. Cancel the subscription **immediately**, without a prorated credit. Its webhook then takes Plus away.
3. Record the refund, with the id from the log line:

```sh
pnpm exec wrangler d1 execute kotivalo --env production --remote --command \
  "UPDATE plus_billing SET refunded_at = unixepoch() * 1000 WHERE subscription_id = '<subscription id>' AND withdrawn_at IS NOT NULL AND refunded_at IS NULL"
```

`plus.withdrawal_email_failed` means that only the confirmation email is missing: write to the user with the purchase and the date and time of `withdrawn_at`.

### A refund that failed later

Stripe can report a refund as failed days after it accepted it (a closed card or account). `plus.refund_failed` in the logs (and its alert issue) has the `refundId`. The purchase no longer counts as refunded, and the user is still owed the money, also when they have deleted the account since:

1. Check that this refund id hasn't been paid already: a new event about the same refund (an edit or a resend in the Dashboard) raises the alert and empties `refunded_at` again. If it has, only do step 4.
2. Open the refund by its id in the Stripe Dashboard. Its metadata has the `subscription_id`, and its payment the user's email address.
3. Pay the amount back in another way, a bank transfer: write to the user and ask for their account number. Note the refund id in the alert issue once it is paid.
4. Record it, if the account still exists:

```sh
pnpm exec wrangler d1 execute kotivalo --env production --remote --command \
  "UPDATE plus_billing SET refunded_at = unixepoch() * 1000 WHERE subscription_id = '<subscription id>' AND withdrawn_at IS NOT NULL AND refunded_at IS NULL"
```

### The webhook's events

The endpoint is `https://kotivalo.app/api/stripe/webhook`, subscribed to `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `refund.updated` and `refund.failed`. Without the refund events a late failure goes unseen.

### Webhooks on your own machine

To try events against Stripe's test mode locally, put the settings from `.dev.vars.example` in `.dev.vars` and forward events:

```sh
stripe listen --all-snapshot --forward-to localhost:3000/api/stripe/webhook
```

It prints the signing secret (`whsec_…`): that is `STRIPE_WEBHOOK_SECRET`. Test clocks make renewals, and a card that fails them, without waiting: make a customer on a clock (`test_clock`), put its id in the local account's `plus_billing.customer_id`, subscribe it through the API and advance the clock (`pm_card_chargeCustomerFail` as the default card fails the next renewal). Remove `.dev.vars` afterwards, or the Playwright tests use Stripe too.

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

## Tax help

The tax help (openspec: tax-help) answers from the Tax Administration's guidance on renting out a flat, which is in the code: `src/features/tax-help/guidance/text.json`, with the date it was read. `catalogue.ts` beside it says which sections of the four pages on vero.fi are used. vero.fi allows reusing its content, also by machine ([the page on reusing it](https://www.vero.fi/tietoa-verohallinnosta/yhteystiedot-ja-asiointi/asioi-verkossa/vero.fi-sisaltokuvaus-ja-sisaltojen-hyodyntaminen)); its name and logo may not suggest that it endorses Kotivalo.

- **Checking:** `pnpm tax-guidance:check` compares `text.json` with the pages and names the sections that changed or are gone. The workflow `.github/workflows/tax-guidance.yml` runs it every Monday and by hand. A failed run is the notice (GitHub emails the workflow's author, as with the monitor in "Alerts"); it is not a required check, so a change on vero.fi never blocks a merge.
- **Updating:** `pnpm tax-guidance` rewrites `text.json`. Read the diff, correct the ready answers that the tests of their quotes now fail on, rerun the evaluation and merge.
- **Evaluating:** `pnpm tax-help:evaluate` runs the questions of `scripts/tax-help/questions.ts` through the feature's own code with the real models, and prints each one's picked sections, quotes and answer for a person to read. It costs about $0.01 a question, so it prints the estimate and runs only with `EVAL_CONFIRM=yes` (`EVAL_RUNS=3` runs each question three times, `EVAL_ONLY=jaakaappi-900,mokki` some of them, and `EVAL_PARALLEL`, 8 by default, how many at once; `MISTRAL_API_KEY` in the environment). Run it when a prompt, a model, the section descriptions or the guidance changes, and read every answer.

## Index figures

The suggested rent in _Muuta vuokraa_ (openspec: rent-increases) uses the cost-of-living index (1951:10=100), whose monthly point figures Kotivalo reads from Statistics Finland's open data: the table 11xl of the PxWeb API, `https://pxdata.stat.fi/PxWeb/api/v1/fi/StatFin/khi/11xl.px`, from `platform/index-source.server.ts`. The data is licensed CC BY 4.0, so wherever a figure is shown it says "Lähde: Tilastokeskus". No personal data is sent: the request names only the table and the months.

- **Settings:** `INDEX_SOURCE` in `wrangler.jsonc`: `statfin` (production and staging) or `fixed` (local runs, tests, CI and the open demo: a committed table of real figures in `src/server/index-figures/fixed-figures.ts`, no network). No secret.
- **Keeping:** the figures are kept in D1 (`index_figures`). A month is published on the 14th of the next month; when the latest month kept is older than the one that should be out, the next form that needs the figures reads them again, at most once an hour. Statistics Finland allows 30 calls in 60 seconds, so this stays far under.
- **The fixed table** ends at November 2026. Add the later months by reading the table again (the query is in `queryFor()` of the adapter) when a local run or the demo should show them; nothing in production reads it.
- **Alerts:** `rent_increase.index_fetch_failed` (`warn`) is a call that failed or timed out; the forms use the figures kept and the owner types the lease's figure. `rent_increase.index_response_invalid` (`error`, so the monitor opens an alert issue) is an answer of an unexpected shape, or a 400, 404 or 410: Statistics Finland may have changed or moved the table. Read `json-stat.ts` and the answer, and fix the parser; until then the forms keep working with the figures kept. `rent_increase.index_save_failed` (`error`) is a failed save to D1: the form that asked got the figures, and the next read is tried after an hour.

## Receipt reading

Reading a receipt or invoice into a new expense (Kotivalo Plus; openspec: receipt-reading) sends the file to Mistral AI's OCR on the EU endpoint `https://api.eu.mistral.ai`, from `platform/ai.server.ts`. The code never uses Mistral's Files API, batch jobs or a preview model, which the organization's zero data retention doesn't cover.

- **Settings:** `AI_PROVIDER` in `wrangler.jsonc`: `capture` (local, tests, CI: fixed answers, no network), `mistral` (staging and production) or `off`. The secret `MISTRAL_API_KEY` is in `secrets.required` of production and staging.
- **Setting the key:** `wrangler secret put MISTRAL_API_KEY --env production`, and the same with `--env staging`. A deploy fails while it is missing, so set it before merging. Locally the capture provider needs no key; for a real reading put it in `.dev.vars` and set `AI_PROVIDER` to `mistral` there.
- **Spending limit:** set it in Mistral's console (Admin, Billing) before the launch. The app's own allowance is 20 pages a day per user and 3,000 a day for everyone (`AI_PAGES_PER_DAY`, `AI_PAGES_ALL_PER_DAY`); the shared one keeps a runaway day from costing more than the limit.
- **Before each launch and after a plan change**, check in the console that the organization's zero data retention is on and that training on the data is off, and write the date in `docs/privacy/subprocessors.md` and in the record of processing, 1.12.
- **Turning it off:** set `AI_PROVIDER` to `off` and deploy. The entry form then shows no receipt reading and the server refuses a reading with `reading_unavailable`.

## License

[MIT](LICENSE)
