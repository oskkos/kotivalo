# public-demo Specification

## Purpose
Lets anyone look at Kotivalo with made-up data at `demo.kotivalo.app`, without an account: as an owner with Kotivalo Plus or as a co-owner with the free version. Nothing a visitor does is saved, and the demo shares nothing with production.
## Requirements
### Requirement: The demo shares nothing with production
The Wrangler environment `demo` SHALL deploy the Worker `kotivalo-demo`, served only at `demo.kotivalo.app` (no `workers.dev` address and no preview URLs), with a D1 database and an R2 bucket of its own, neither production's nor staging's. Its `APP_ENVIRONMENT` SHALL be `demo`. It SHALL have no Cron Triggers and no secrets, and SHALL reach no outside service: `EMAIL_TRANSPORT`, `PUSH_TRANSPORT` and `PAYMENTS` SHALL be `off` and `AI_PROVIDER` `stored` ("Where AI processing happens").

**No Playwright test:** it is the deploy configuration, not a page; Vitest reads `wrangler.jsonc`.

#### Scenario: The demo uses none of the other environments' bindings
- **WHEN** `wrangler.jsonc` is read
- **THEN** `env.demo`'s Worker name, D1 `database_id`, R2 bucket and route each differ from `env.production`'s and `env.staging`'s

#### Scenario: The demo has no secrets, jobs or outside services
- **WHEN** `wrangler.jsonc` is read
- **THEN** `env.demo` requires no secrets, its `triggers.crons` is empty, `EMAIL_TRANSPORT`, `PUSH_TRANSPORT` and `PAYMENTS` are `off` and `AI_PROVIDER` is `stored`

### Requirement: Entering the demo without an account
In the demo a visitor who has not chosen a role SHALL be sent to `/demo` from `/`, `/sign-in` and every page that needs a signed-in user. `/demo` SHALL say that the demo is a look at Kotivalo with made-up data and that changes are not saved, and SHALL be in the language the visitor has chosen in the demo or on the page they came from, or else in Finnish ("Choosing the language before sign-in"). It SHALL have the language menu, the links to the privacy notice and the terms, and one button for each role:
- **Annika**: three flats and Kotivalo Plus
- **Oskari**: the free tier, one flat of his own and one shared with Annika

Choosing a role SHALL open `/` as that person, with no email address, code, name or acceptance of the terms asked. The role SHALL be kept in a cookie until the browser is closed. The buttons SHALL work before the page's scripts have loaded. The demo SHALL accept no other way of signing in and make no accounts. Outside the demo `/demo` SHALL be shown as a page that was not found.

#### Scenario: A visitor enters as Annika
- **WHEN** a visitor opens the demo's `/` and selects Annika on `/demo`
- **THEN** they see the flats list with `Koivukatu 8 A 14`, and no email address or code was asked for

#### Scenario: A page address without a role leads to the role page
- **WHEN** a visitor who has not chosen a role opens `/statistics` or `/sign-in` in the demo
- **THEN** they are on `/demo`

#### Scenario: The role page is in Finnish without a choice
- **WHEN** a visitor whose browser language is English, who has chosen no language, opens the demo's `/`
- **THEN** `/demo` is in Finnish

#### Scenario: The language comes along from the front page
- **WHEN** a visitor opens the demo at `/?language=sv`, as the Swedish front page links to it
- **THEN** `/demo` is in Swedish

#### Scenario: Choosing the language before entering
- **WHEN** a visitor chooses Svenska on `/demo` and then Oskari
- **THEN** the flats list is in Swedish

#### Scenario: An unknown role is no one
- **WHEN** a request in the demo carries the role cookie with a value that is neither `annika` nor `oskari`
- **THEN** it is treated as not signed in

#### Scenario: The role page exists only in the demo
- **WHEN** `/demo` is opened in production
- **THEN** the page says that it was not found, and the role cookie signs nobody in

### Requirement: The band names the demo and the role
Every page of the demo opened in a role SHALL show at its top a band that names the demo and the person, says _Kotivalo Plus_ or _Ilmaisversio_ by the role, and has two links: _Vaihda roolia_, which opens `/demo`, and _Luo ilmainen tili_, which opens `https://kotivalo.app/sign-in` in the page's language. Outside the demo the band SHALL NOT be shown.

#### Scenario: The band names Annika
- **WHEN** a visitor in the role of Annika opens the flats list in Finnish on a 390 × 844 px screen
- **THEN** the band shows the demo, `Annika` and _Kotivalo Plus_, the link _Luo ilmainen tili_ points to `https://kotivalo.app/sign-in?language=fi`, and the page doesn't scroll sideways

#### Scenario: Changing the role
- **WHEN** a visitor in the role of Annika selects _Vaihda roolia_ and then Oskari
- **THEN** the flats list is Oskari's and the band shows `Oskari` and _Ilmaisversio_

#### Scenario: Changing the role in another tab
- **WHEN** a visitor has the demo open as Annika in one tab, changes to Oskari in another, and opens `/account` from the navigation of the first
- **THEN** the band of the first tab shows `Oskari` and _Ilmaisversio_, like the page's data

#### Scenario: No band outside the demo
- **WHEN** a signed-in user opens `/` in production
- **THEN** no demo band is shown

### Requirement: The demo's flats show what Plus adds
The demo's data SHALL hold two people, with made-up names, addresses, tenants and papers:
- **Annika Kotivalo**, who holds Kotivalo Plus, owns half of `Koivukatu 8 A 14` and all of `Satamakatu 2 C 5` and `Esimerkkikatu 5 A 6`
- **Oskari Kotivalo**, who doesn't hold Plus, owns the other half of `Koivukatu 8 A 14` and all of `Kuusikuja 3 B 12`

So Oskari SHALL have Plus features on `Koivukatu 8 A 14`, which Annika's Plus covers, and not on `Kuusikuja 3 B 12`, his one flat that counts toward the free tier's limit ("The free tier's flat limit").

Every let flat SHALL have rent payments up to the month before the data was filled in. Every let flat but `Koivukatu 8 A 14` SHALL also have the rent of the month it was filled in paid, so that after the due day each person sees one late rent and one paid. The data SHALL hold income and costs in the current and the previous year for each person, so that the statistics and the year summary show figures for both years. The papers and receipts SHALL be readable samples marked as examples, and at least one housing company paper SHALL have a stored AI reading. The data SHALL be the demo's own: the user guide's demo accounts SHALL stay as they are.

**No Playwright test:** the data is filled in by the nightly workflow's Playwright run itself, which checks these scenarios before it exports the data; Vitest checks the exported rows' owners and Plus.

#### Scenario: Annika's Plus covers the shared flat for Oskari
- **WHEN** the demo's data has been filled in
- **THEN** Annika holds Plus and Oskari doesn't, `Koivukatu 8 A 14` has them as owners with 5000 basis points each, and only `Kuusikuja 3 B 12` counts toward Oskari's limit

#### Scenario: The data reaches the month before
- **WHEN** the demo's data is filled in on 2027-01-15
- **THEN** the latest rent payment of `Koivukatu 8 A 14` is for `2026-12`, and both 2026 and 2027 have an entry

#### Scenario: Only the shared flat's rent is unpaid
- **WHEN** the demo's data is filled in on 2027-01-15
- **THEN** `Esimerkkikatu 5 A 6` and `Kuusikuja 3 B 12` have a rent payment for `2027-01`, and `Koivukatu 8 A 14` has none

### Requirement: The demo saves nothing
In the demo the database and the file storage SHALL be read-only for the whole Worker: every statement but a read, and every storing or removing of a file, SHALL fail before it reaches them, whatever function, route or middleware sends it. No code path SHALL be exempt.

Every server function that is called with `POST` SHALL be refused before it runs, with the reason `demo_read_only`, except those listed as only reading. A new such function SHALL be refused without being listed. Outside the demo nothing of this SHALL apply.

#### Scenario: A refused change leaves the data as it was
- **WHEN** a visitor in the role of Annika fills in a new expense of 120,00 € for `Koivukatu 8 A 14` and saves it
- **THEN** it is refused, and after reloading the flat's entries have no such expense

#### Scenario: A write past the refusal fails
- **WHEN** code in the demo sends an `INSERT`, `UPDATE` or `DELETE` to the database, alone or in a batch, or a file to the storage
- **THEN** it fails with an error, and the database and the storage are unchanged

#### Scenario: Reading works in the demo
- **WHEN** a repository reads flats with a plain `SELECT` or one that begins with `WITH` in the demo
- **THEN** the rows are returned

#### Scenario: A new server function is refused by default
- **WHEN** a server function with the method `POST` that no list names is called in the demo
- **THEN** it is refused with `demo_read_only` and its handler doesn't run

#### Scenario: Production saves as before
- **WHEN** `APP_ENVIRONMENT` is `production` and a flat is added
- **THEN** the flat is saved

### Requirement: A refused change leads to a free account
Where the app shows why a change failed, a change refused with `demo_read_only` SHALL be shown as information, not as an error: that the demo doesn't save changes, and that a free account lets the visitor add a flat of their own, with the button _Luo ilmainen tili_ to `https://kotivalo.app/sign-in`. What the visitor typed SHALL stay in the form. The forms SHALL NOT warn beforehand: `/demo` and the band already tell that it is a demo. No error reference SHALL be shown, and the refusal SHALL NOT be logged as an error. The addresses that a payment returns to, `/plus/ready` and `/account?subscription=updated`, SHALL lead to `/account`.

Reading a receipt or a paper with AI and asking a tax question SHALL be refused the same way, with a text that says the demo sends nothing to AI. Readings stored in the demo's data and the ready tax questions SHALL be shown.

#### Scenario: Saving an entry in the demo
- **WHEN** a visitor in the role of Annika saves a new expense of 120,00 €
- **THEN** the form says that the demo doesn't save changes, has the button _Luo ilmainen tili_ pointing to `https://kotivalo.app/sign-in`, and still has 120,00 in its amount field

#### Scenario: Opening a payment's return address in the demo
- **WHEN** a visitor in the role of Annika opens `/plus/ready` or `/account?subscription=updated`
- **THEN** they are on `/account`, and no error is shown or logged

#### Scenario: Choosing a receipt in the demo
- **WHEN** a visitor in the role of Annika chooses a photo as a new expense's receipt
- **THEN** the form says that the demo sends nothing to AI, and not that the reading failed

#### Scenario: Asking a tax question in the demo
- **WHEN** a visitor in the role of Annika asks a tax question of their own
- **THEN** the page says that the demo sends nothing to AI, the question stays in the field, and a ready question still opens its answer

### Requirement: What works in the visitor's browser in the demo
In the demo the language and the appearance chosen on the account page SHALL take effect and be kept in the browser's cookies only, not on the account. The two people SHALL be the same in every language; what was written into the data, such as a note, SHALL stay in Finnish. Downloads that only read (receipts, documents, the year summary's PDF, rent invoices and the data export) SHALL work.

The account page SHALL NOT have a Sign out button in the demo, and the demo SHALL offer no installing: no install card, no _Sovellus_ section, no install line on a page and no link to the web app manifest.

#### Scenario: Changing the language on the demo's account page
- **WHEN** a visitor in the role of Annika chooses English on `/account` in the demo
- **THEN** the page loads again in English, and Oskari's pages are in English too after changing the role

#### Scenario: Changing the appearance in the demo
- **WHEN** a visitor in the role of Annika chooses Tumma on `/account` in the demo
- **THEN** the page turns dark and stays dark after opening `/`

#### Scenario: Downloading one's data in the demo
- **WHEN** a visitor in the role of Annika selects _Lataa tiedot_ in the demo
- **THEN** a ZIP file with the demo's flats is downloaded

#### Scenario: No sign-out and no installing in the demo
- **WHEN** a visitor in the role of Oskari opens `/account` and `/` in the demo
- **THEN** neither page has a Sign out button, the install card or the section _Sovellus_, and the page has no `link[rel="manifest"]`

### Requirement: The demo is not indexed and limits requests
Every response of the demo's Worker SHALL carry the header `X-Robots-Tag: noindex, nofollow`. A role SHALL be chosen only with a `POST` request, so that a crawler following links stays on `/demo`.

The demo SHALL answer 429 to an IP address that has sent more than 120 requests to the Worker in a minute, before it reads the database. The address SHALL be used only for the count and SHALL NOT be stored or logged. The limit is approximate, because Cloudflare counts it in each of its locations.

**No Playwright test:** a response header and Cloudflare's rate limiter, which the browser tests' local build doesn't have; Vitest Workers tests read the header and call the limit with a counter of their own.

#### Scenario: The demo's pages carry the robots header
- **WHEN** `GET /demo` is answered in the demo
- **THEN** the response has `X-Robots-Tag: noindex, nofollow`

#### Scenario: Too many requests
- **WHEN** the limiter says that an IP address is over its limit
- **THEN** the demo answers 429 without reading the database

#### Scenario: A link can't choose a role
- **WHEN** the address that chooses a role is requested with `GET`
- **THEN** the response is 405 and sets no cookie

### Requirement: The demo's visits and refused changes are counted
The demo SHALL log at `info`:
- `demo.entered` when a role is chosen: the role, the language, and whether it was the first choice or a change of role
- `demo.change_refused` when a change is refused: the server function's name and the role

Neither line SHALL hold what the visitor typed, an address or anything that tells one visitor from another. The demo SHALL NOT take log lines from the browser: `POST /api/log` SHALL answer 204 and write nothing. The README SHALL tell how to read the counts, which are kept as long as the other logs, 7 days.

**No Playwright test:** log lines are not visible in the browser; Vitest Workers tests read them.

#### Scenario: Entering is counted
- **WHEN** a visitor with Finnish as the language chooses Annika and then changes to Oskari
- **THEN** two `demo.entered` lines are logged: `annika`, `fi`, first; and `oskari`, `fi`, a change of role

#### Scenario: A refused change is counted without its content
- **WHEN** Annika's new expense with the note `Oma muistiinpano` is refused
- **THEN** one `demo.change_refused` line names `createTransaction` and `annika`, and no line contains `Oma muistiinpano`

#### Scenario: The browser's log lines are dropped
- **WHEN** the browser sends a line to `/api/log` in the demo
- **THEN** the response is 204, and nothing is logged or written

### Requirement: The demo starts over every night
Every night, between 02:00 and 06:00 in Finland, a workflow SHALL deploy `develop`'s latest commit to the demo: it SHALL fill in the demo's data into an empty local database through the app's forms, drop every table of the demo's database, import the data, copy its files and deploy the app. It SHALL also be startable by hand. The drop SHALL refuse any database but the one of the environment it was asked to reset, and never run against production's. The workflow SHALL refuse data over the seed's row budget, and SHALL fail when the demo's pages don't answer from the deployed commit or a flat's documents page doesn't open in a role.

The deploy token SHALL be available only to the steps that call Cloudflare.

**No Playwright test:** it is a GitHub Actions workflow against Cloudflare; Vitest covers the guards and reads the workflow file.

#### Scenario: The reset takes only the environment it was asked for
- **WHEN** the reset is asked for `demo` with a build made for `staging`, or for `production`
- **THEN** it stops without running a statement

#### Scenario: The demo's reset uses the demo's database
- **WHEN** the reset is asked for `demo` with the demo's build
- **THEN** every statement is sent with `--env demo`

#### Scenario: The demo's token stays with the steps that call Cloudflare
- **WHEN** `demo.yml` is read
- **THEN** only the steps that reset the database, copy the files and deploy hold `CLOUDFLARE_DEMO_TOKEN`

#### Scenario: A flat's documents page that fails stops the workflow
- **WHEN** the deployed demo answers its public pages from the deployed commit, but the documents page of Annika's flat with 500
- **THEN** the workflow fails and names the page and the status

#### Scenario: The demo is deployed nightly from develop
- **WHEN** `demo.yml` is read
- **THEN** it runs on a daily schedule and by hand, and on no pull request

