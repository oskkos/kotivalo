# funnel Specification

## Purpose
Counting how far new accounts get, from the data the database already stores, as aggregate numbers an operator reads by hand from production.

## Requirements
### Requirement: Counting how far new accounts get
The funnel SHALL count, for each calendar month (UTC) in which accounts were created, from the twelve latest months with accounts, how many accounts were created and how many of them reached each step, from the data the database already stores:
- *named*: the account has a display name ("Asking for a display name")
- *flat*: the account has access to at least one flat, as an owner or a member
- *tenancy*: the account added at least one tenancy (`tenancies.created_by`)
- *payment or entry*: the account recorded at least one rent payment (`rent_payments.created_by`) or entry (`transactions.created_by`)
- *Plus*: the account holds Kotivalo Plus ("Holding Kotivalo Plus")

The counts SHALL be given in two rows per month: accounts that came by an invitation, whose earliest access to a flat is to a flat that another account had access to before them, and all other accounts. A deleted account ("Deleting one's account") SHALL NOT be counted in any step; each month SHALL show the number of its deleted accounts apart. A step counts what the account has now: a flat that was deleted, and a Plus that ended, no longer count.

**No Playwright test:** a database query run by hand from a script, with no page in the app; a Vitest Workers test runs the query against a local D1 with every migration applied.

#### Scenario: The steps of a month
- **WHEN** in December 2026 Annika's account was created, named, added `Kuusikuja 3 B 12`, a tenancy and a rent payment; Pekka's account was created and named and added no flat; and Liisa's account was created and never named
- **THEN** December 2026's row of other accounts has 3 accounts, 2 named, 1 flat, 1 tenancy, 1 payment or entry and 0 Plus

#### Scenario: An invited account is counted apart
- **WHEN** Annika has had `Kuusikuja 3 B 12` since November 2026, and Jussi's account, created in December 2026, accepted her invitation to it
- **THEN** December 2026's row of invited accounts has 1 account, named and with a flat, and its row of other accounts does not count Jussi

#### Scenario: An invited account that adds its own flat later
- **WHEN** Jussi accepted an invitation to Annika's flat and later added `Koivupolku 7 A 4` and its tenancy
- **THEN** Jussi is counted in the row of invited accounts, with a flat and a tenancy

#### Scenario: An entry counts as the payment step
- **WHEN** an account has no rent payments and one expense entry
- **THEN** it is counted in *payment or entry*

#### Scenario: A deleted account is not counted
- **WHEN** of December 2026's three accounts one was deleted
- **THEN** December 2026 counts 2 accounts in its rows and shows 1 deleted

#### Scenario: Months without accounts are left out
- **WHEN** accounts were created in October and December 2026 but not in November
- **THEN** the funnel has rows for October and December 2026 and none for November

### Requirement: The funnel holds no personal data
The funnel SHALL be computed in the database by one read query that groups by month and returns only the month, the row (invited or other) and counts: no account ids, names, email addresses, flat addresses, amounts or dates finer than a month. The query SHALL only read, and SHALL NOT be stored or logged anywhere with its result. The privacy notice SHALL NOT change for it.

**No Playwright test:** a database query run by hand from a script; Vitest covers it.

#### Scenario: The query returns only counts by month
- **WHEN** the query runs against a database with accounts, flats, tenancies and payments
- **THEN** every row it returns has only the month, the row's kind and numbers, and no value from an account or a flat

#### Scenario: The query only reads
- **WHEN** the query's text is checked
- **THEN** it is a single `SELECT` statement, with no `INSERT`, `UPDATE`, `DELETE`, `CREATE`, `DROP` or `ALTER`

### Requirement: Reading the funnel from production
The script `pnpm funnel` SHALL run the funnel's query against the production database through Wrangler (`wrangler d1 execute kotivalo --env production --remote`), with the operator's own Cloudflare sign-in or `CLOUDFLARE_API_TOKEN`, and print one table: for each month, newest first, the two rows with their counts, each step also as a percentage of the row's accounts, and the deleted accounts. A failed Wrangler run SHALL end the script with an error and the reason, and print no table. The README SHALL say how to run it and what the numbers do and don't show.

**No Playwright test:** a script run by hand against production; Vitest covers building the command and the table.

#### Scenario: The command reads production
- **WHEN** the script builds its Wrangler command
- **THEN** it is `wrangler d1 execute kotivalo --env production --remote --json --command` with the funnel's query

#### Scenario: The table with percentages
- **WHEN** December 2026's row of other accounts has 4 accounts, 3 named, 2 with a flat, 1 tenancy, 1 payment or entry and 0 Plus
- **THEN** the table shows for it `4`, `3 (75 %)`, `2 (50 %)`, `1 (25 %)`, `1 (25 %)` and `0 (0 %)`

#### Scenario: A failed run prints no table
- **WHEN** Wrangler ends with an error, for example without a Cloudflare sign-in
- **THEN** the script ends with a non-zero exit code and Wrangler's message, and prints no table

