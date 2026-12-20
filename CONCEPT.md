# Kotivalo – concept and technical choices

> **Valoa vuokranantajan arkeen.** _(Light for a landlord's everyday life.)_
> Concept draft · November 2026

## 1. What Kotivalo is

Kotivalo is a mobile app for private landlords with one or more rental flats. It replaces piles of receipts and spreadsheets: flats, tenants, income, expenses and receipts live in one place, and at year end the figures for the tax return (Finnish form 7H) are ready per owner.

**Target group:** individuals and couples with 1–10 investment flats, often co-owned.

**Languages: Finnish, Swedish and English from day one.** Finnish is the primary language: the app is built for the Finnish rental market and Finnish taxation, and copy is written in Finnish first. Swedish (as used in Finland) and English ship with the first release. Tax terms (e.g. form 7H, rahoitusvastike) also show the original Finnish term, because the Tax Administration's forms and guidance use them.

**Core promise:**

- All flats and tenancies at a glance
- Log income or an expense in seconds, with the receipt attached as a photo
- See how net income develops, monthly and yearly
- Tax return figures ready for **your own share**

## 2. Name and brand

|          |                                                                  |
| -------- | ---------------------------------------------------------------- |
| Name     | **Kotivalo**                                                     |
| Tagline  | _Valoa vuokranantajan arkeen._                                   |
| Logo     | A sun under a roof: a yellow circle with a roof chevron above it |
| Typeface | Nunito (700 / 800 / 900)                                         |

**Colors**

| Role          | Color         | Hex       |
| ------------- | ------------- | --------- |
| Primary, text | Dark plum     | `#2B1B3D` |
| Accent        | Yellow        | `#FFB020` |
| Background    | Cream         | `#FFF7EA` |
| Secondary     | Pale lavender | `#CDBEDD` |

**Name background.** The first candidate, _Voura_, was dropped because a US investment app of the same name exists (voura.com). _Vuokrio_ and _Kotilo_ were also taken. Kotivalo was chosen. A quick web search found no app or company with the same name.

> ⚠️ **Check before launch:** the Finnish Patent and Registration Office (PRH) trademark search and EUIPO TMview (class 36), the Finnish business register (YTJ), domains (.fi / .app / .com), and the App Store and Google Play. The name combines common words, so it is weaker as a trademark than an invented word.

## 3. Screens

All screens are sketched on the [Design canvas](https://claude.ai/artifact/DGX1pDjibhPqZjLUjm8jTb) (390 × 844, phone). The app UI is in Finnish; the Finnish screen names are in parentheses.

| Screen                                                | Content                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Front page** (Etusivu)                              | For a visitor at `/` (not on the canvas; the sign-in page's look): who Kotivalo is for, the main message (a flat owned together), the supporting messages, what it does, screenshots, the free version and Plus, the guide, a sign-in button in view on a phone.                                                                                              |
| **Splash** (Käynnistysnäkymä)                         | Plum background, the sun rises and the roof draws in, loading bar. Motion off when the device has reduced motion on.                                                                                                                                                                                                                                          |
| **Flats** (Asunnot)                                   | Monthly rent summary (received / expected), flat cards: status (paid / late / vacant), ownership split, rent. A vacant flat has a + button for a new tenant.                                                                                                                                                                                                  |
| **New flat / edit** (Uusi asunto)                     | Address, room count, floor area, owners and shares (+ invite), rent, maintenance charge, financing charge (income-recognised / capitalised), tenant.                                                                                                                                                                                                          |
| **Flat details** (Asunnon tiedot)                     | Basics, ownership, this month's rent status, charges, deposit, contract, accumulated capitalised charge, latest transactions. Menu: edit, end tenancy, add tenant, change rent / charge, ownership and sharing.                                                                                                                                               |
| **End tenancy** (Päätä vuokrasuhde)                   | Who gave notice, notice date, last rent day, notice-period hint, and the deposit with a note that its return is recorded later from the Tenancy page (#93).                                                                                                                                                                                                   |
| **Another tenancy** (Vuokrasuhde, muu)                | An earlier tenancy, or one that starts after the current one, opened from the Tenancy page's list: the Tenancy page's cards (details, occupants, rent, fees, deposit, lease) with an ended tenancy's values as on its last rent day. Owners change them as on the Tenancy page; members see it without the buttons. Not on the canvas; follows _Vuokrasuhde_. |
| **New tenant** (Uusi vuokralainen)                    | Contact details, contract type (open-ended / fixed-term), start date, rent, deposit, due day, contract (a lease document, see #93).                                                                                                                                                                                                                           |
| **Change rent / charge** (Muuta vuokraa / vastiketta) | Rent, maintenance charge or financing charge: new amount and effective date, effect on next year, change history.                                                                                                                                                                                                                                             |
| **Ownership and sharing** (Omistus ja jakaminen)      | Current owners, change form (shares, date, reason), access removal, ownership history.                                                                                                                                                                                                                                                                        |
| **New entry** (Uusi kirjaus)                          | Income / expense, amount, category + tax hint, flat, date, note, recurrence, receipt.                                                                                                                                                                                                                                                                         |
| **Expense details** (Menon tiedot)                    | Amount, category, deductibility, receipt preview and full-screen view.                                                                                                                                                                                                                                                                                        |
| **Statistics** (Tilasto)                              | Net income curve monthly / yearly, change vs. previous period, income and costs by category, occupancy rate, expenses as a share of income, a flat's rent and charges over time.                                                                                                                                                                              |
| **Year summary** (Vuosiyhteenveto)                    | Menus: flat and person (own share / other owners / whole flats). Form 7H breakdown, capitalised charges, capital income tax estimate, reminders for the tax return (own share of a finished year), PDF and copy.                                                                                                                                              |
| **Account** (Tili)                                    | Profile, subscription, notifications, tax settings, bank connection, data export.                                                                                                                                                                                                                                                                             |

Navigation: bottom bar _Flats · Statistics · [new entry] · Taxes · Account_. The receipt icon in the middle opens a new entry. Built: all five items, on the flats list, the statistics, the year summary and the account page.

## 4. Logic and decisions

### 4.1 Every change is time-bound

Rent, charges, ownership shares and tenancies are stored as **validity periods** (from–to), not as values that get overwritten. That way the year summary handles mid-year changes correctly, and the history is kept for tax purposes.

### 4.2 Tenancy: ending one and adding a new tenant are separate actions

In practice there is rarely a new tenant ready when notice is given, so "change tenant" was split into two actions:

1. **End tenancy.** The flat's status is _Notice given_ until the last rent day and _Vacant_ after that. The form doesn't ask for the deposit return: notice is usually given months before the final inspection, so the return is recorded later on a page of its own (see _Deposit return_ below).
2. **Add tenant.** Possible at any time; the previous tenancy stays in the history.

**Notice periods** ([Act on Residential Leases 481/1995](https://www.finlex.fi/fi/lainsaadanto/1995/481), as amended by 531/2026 in force 1.10.2026; #18). The app suggests the earliest legal end date; the user can choose a later one.

- **Counting:** the notice period runs from the last day of the calendar month in which notice was given (§52), so an open-ended tenancy ends on the last day of a month. Tenant gives notice on 15.3. → the tenancy ends on 30.4.
- **Tenant:** 1 month.
- **Landlord**, depending on when the contract was made, because the amendment keeps the old §52(2) and (4) for contracts made before 1.10.2026 unless the parties agree otherwise:
  - contract made on or after 1.10.2026: 4 months if the tenancy has lasted without a break for at least 2 years immediately before the notice, otherwise 3 months;
  - contract made before 1.10.2026: 6 months if it has lasted at least 1 year, otherwise 3 months.
- So a tenancy records the date the contract was made (_Contract made_, defaulting to the start date). Deriving the rule from the start date would be wrong for a contract signed before 1.10.2026 that starts after it.
- The periods are minimums: a longer landlord's or shorter tenant's period may be agreed, the opposite is void (§52). The suggestion is therefore a lower bound, never a fixed value.
- **Fixed-term** tenancies end when the term runs out and can't be ended by notice (§4, §51); earlier only by agreement or with a court's permission (§55). The End tenancy screen shows no notice-period hint for them. If the contract is first fixed-term and then open-ended, notice can end it at the earliest at the end of the fixed term (§4, contracts made on or after 1.10.2026).
- **Notice date** means the date notice was received: notice is always in writing; the landlord's states the end date and the grounds and is delivered verifiably (§54, §13 a), and an electronic notice counts as received on the third day after the alert message.
- **Moving day** (§68): the end date for contracts made on or after 1.10.2026; the next weekday after it for older contracts. Rent runs to the end date either way.
- The app shows these as hints, not legal advice.

**Rent payments** (#25). Rental income is taxed in the year it is received: "Tulo katsotaan sen verovuoden tuloksi, jona se on nostettu, merkitty verovelvollisen tilille tai muutoin saatu vallintaan." ([Income Tax Act 1535/1992](https://www.finlex.fi/fi/lainsaadanto/1992/1535) §110). December's rent paid in January is next year's income, and rent never paid is no income. So payments are recorded, not assumed:

- The owner marks a month's rent as paid with one tap. The amount defaults to the expected rent and the date to today; both can be changed.
- A month can have several payments. Less than the expected rent shows as _Partly paid_ with the amount missing.
- _Late_ is counted from the tenancy's due day, e.g. "10 days late".
- The expected rent of a month that a tenancy starts or ends in is the month's rent in proportion to the days the tenancy runs, rounded to the cent (15.–30.11. is 16 of 30 days: 474,67 € of 890 €). It only drives the status; the owner records the amount actually paid. In a tenancy's first month the due date is no earlier than its start.
- A month's payments are deleted and recorded again, not edited. Only owners record and delete them.
- The year summary (#34) takes gross rent from the payments received in the year, by payment date. Months without a payment are shown as a warning ("rent for 3 months not marked"), never assumed paid.
- A deposit is not income: it is a debt to the tenant. The part kept for unpaid rent (or used as the last months' rent) is rental income in the year it is kept. The part kept for damage is tax-free compensation, and the repair costs are deductible only where they exceed it and any other compensation (Tax Administration, [Vuokratulojen verotus](https://www.vero.fi/syventavat-vero-ohjeet/ohje-hakusivu/49336/vuokratulojen-verotus8/) §2.1.3, example 1). The deposit return (#93) records which is which.
- **Deposit return** (#93). Once the tenancy has ended, the owner records the return from the Tenancy page: in full, or with deductions kept for unpaid rent and for damage and cleaning, with the return date and an optional note. The amount returned is computed (deposit minus the amounts kept), never typed.
  - **Deadline.** The deposit is returned, or its keeping notified in writing with the grounds and an estimate, usually within 14 days of the end of the tenancy or the handover of the flat (Act on Residential Leases § 8, as amended by 531/2026). Whether the 14 days applies to contracts made before 1.10.2026 wasn't confirmed from the law's text, so the reminder shown from the last rent day words it as a hint (the last rent day plus 14 days) and tells the owner to check the contract. A deposit of more than three months' rent is void for the excess (§ 8(5)); the form warns, but records what was paid.
  - **Rent kept** is recorded as rent payments for the tenancy's months with rent missing, oldest first, paid on the return date, so the months show as paid and row 2.1 counts them in the year of the return. They are labelled _Vakuudesta_ and deleted only with the return.
  - **Damage kept** is a negative part of row 2.4 (_Vuosikorjaukset_) at the user's share on the return date, at most the year's annual repairs; what is over shows on the _Not on form 7H_ card as tax-free compensation.
- Rent is still not an entry (#32): the expected amount comes from the rent periods, and payments are their own records.
- No action marks several months as paid at once; a new issue if it is ever needed.

### 4.3 Financing charge: income-recognised or capitalised

Each flat stores whether the housing company recognises the financing charge (rahoitusvastike) as income or capitalises it, as periods (one treatment for all of the flat's financing charges, #90). The property manager (isännöitsijä) can tell you. Checked against the Tax Administration's detailed guidance [Vuokratulojen verotus](https://www.vero.fi/syventavat-vero-ohjeet/ohje-hakusivu/49336/vuokratulojen-verotus8/) (12.1.2026, §3.8) and the [7H instructions](https://www.vero.fi/en/About-us/contact-us/forms/filling-instructions/7h-rental-income-rental-apartments--instructions/) (#17):

- **Income-recognised:** deducted from rental income in row 2.3, in the year paid. Only the company's bookkeeping decides, not what the money is for or whether it is paid monthly or as a lump sum. A charge once deducted can't later be added to the acquisition cost.
- **Capitalised:** not deducted and not reported on 7H; added to the flat's acquisition cost instead. The app tracks the accumulated amount for when the flat is sold.
- **Partly both:** a company may recognise part of the charges as income and capitalise the rest (e.g. 60 % / 40 %, the same for every shareholder); only the income-recognised part is deductible. The app supports only all-or-nothing today (open, §6).
- **A change of treatment:** the guidance says nothing about a change during the year or a capitalisation decision made after the year. The periods cover both: a month's charge follows the treatment in effect on its first day, and a later decision is entered by correcting the treatment period.
- **Only while rented:** like the other charges, deductible only for the time the flat is let or offered for rent (§4.5).
- **Case law:** deducting income-recognised capital charges has not always been accepted and has in some cases been treated as tax avoidance (§3.8). The year summary says so next to row 2.3 instead of judging the case.

### 4.4 Ownership and sharing are per flat

- Each flat has owners and percentage shares that add up to 100 %.
- **No separate "household" concept.** Access is always granted one flat at a time, by invitation.
- A share can be **0 %**, which means visibility only. For example, a spouse can see flats the other owns alone.
- **Recording rights** (_kirjausoikeus_, #218): an owner can give such a member the right to record on the flat, as an owner does (entries, rent payments, tenancies, charges, documents), with the _Saa kirjata_ switch on the Ownership and sharing page; any owner can revoke it. Ownership, sharing, deleting the flat and the year summary stay with the owners. The right ends when the member becomes an owner. The member records the tenants' data on the owners' behalf; the owners stay its controllers.
- The year summary's person menu lists everyone the user co-owns something with.
- Ownership changes (sale, gift, inheritance, division of property / divorce) are kept in the history. When an owner leaves, their access can be removed, but they still see the data for their period of ownership for their own taxes.
- An **estate of a deceased person** is a single owner until the estate is distributed, and a taxpayer of its own with its own form 7H (TVL 17 §). Kotivalo has no estate feature: the estate is an account of its own (a shareholder signs up for it), invited to the flat and given the deceased's share from the date of death with the reason inheritance; the distribution is an ownership change to the heirs. An estate with only one shareholder isn't distributed: the share goes to that heir from the date of death, with no estate account. For the year of death the estate is taxed on the deceased's and its own income together, so that year's form 7H adds up the deceased's figures (chosen in _Kenen luvut_) and the estate's. If a flat's only owner dies, nobody can change its ownership: a member can still see and download the data. The user guide's Ownership shares page describes this in a short section (#20).

### 4.5 Year summary and taxes

Checked against the [7H instructions](https://www.vero.fi/en/About-us/contact-us/forms/filling-instructions/7h-rental-income-rental-apartments--instructions/) (updated 4.2.2026) and the detailed guidance [Vuokratulojen verotus](https://www.vero.fi/syventavat-vero-ohjeet/ohje-hakusivu/49336/vuokratulojen-verotus8/) (12.1.2026) (#16):

- **Form 7H, per flat.** Each flat gets its own itemisation (one paper form fits two flats; MyTax asks for the same data per flat). The flat's details: the housing company's name and Business ID, the apartment number, the tenant (name and personal identity code or Business ID; with several tenants the name is "several" and the ID left empty), the tenancy period (the whole year when the flat was let in several periods) and the owner's share (%). Then the rows, each the owner's own share for the year:
  - **2.1** gross rent, nothing deducted
  - **2.2** maintenance charges and water charges
  - **2.3** capital charges the housing company recognised as income (§4.3)
  - **2.4** annual repairs
  - **2.5** other costs
  - No profit or loss: the Tax Administration calculates it.
- **Cash basis.** Rent is income in the year it is received (Income Tax Act §110; guidance §2.1.2) and costs are deducted in the year paid (§113; guidance §3.1). Gross rent is the sum of the rent payments received, never the rent computed from the periods (#25).
- **Co-owners split everything by ownership share, not by who paid** (guidance §2.2, §3.1: a 50/50 owner deducts half even if the other owner paid all of it). Each co-owner files their own form. A share that changes during the year is not covered by the instructions; the app applies the share in effect on each payment date (a charge month's first day for charges), which follows from the cash basis, and the form's share field shows the share at the end of the owner's period with a note of the change.
- **Only while let or offered for rent.** Charges and other costs are deductible for the time the flat earns rental income, including vacancies between tenancies when the flat is offered for rent (rental ads, an agent). A long vacancy may not count (guidance §3.1). The year summary deducts the charges for vacant months too, but lists those months so the owner can check them.
- **Annual repairs vs. improvements** (guidance §3.7): an annual repair restores the original level and is deducted in full in the year paid (row 2.4). An improvement is added to the acquisition cost, or, on the owner's request, deducted as equal tenths over ten tax years starting from the year paid (row 2.5); what remains on sale or when letting stops is added to the acquisition cost. Costs of renovating a flat bought for letting before the first tenant moves in go to the acquisition cost.
- **Not on form 7H:** loan interest and capitalised charges. Loan interest is deducted under _Velan korot_ from capital income, not under rental income. Banks report loans and their interest to the Tax Administration, so the figures are on the pre-filled return, and the return's purpose for the loan has to be _tulonhankkimislaina_ (a wrong one is corrected in MyTax or on form 50B). A loan's other costs, such as the arrangement fee (_järjestelypalkkio_) and the service fee (_toimitusmaksu_), are not interest but costs of earning the rent (guidance §3.3). Because the interest is already on the pre-filled return, loans were postponed to a low priority (#35): the year summary does not show loan interest.
- **Reminders on the year summary** (#254): for the own share of a finished year the page has a card _Muista veroilmoituksessa_ with three things Kotivalo can't know: the user's own costs (a landlord association's membership fee, which may be deductible: only the association says so, and row 2.5 is an inference), the loan's purpose, and the loan's other costs. It is the same for every user, changes no figure and is not in the PDF.
- **Usage charges.** Water is named in row 2.2. Parking, sauna and other usage charges paid to the housing company are not named anywhere; the app puts them in row 2.5 as costs of earning the rent (an inference, not stated by the Tax Administration).
- **A rental loss** (costs above the rent) is deducted from other capital income, and a deficit credit can reduce the tax on earned income (guidance §3.12). The year summary shows the net result as negative; the Tax Administration does the rest.
- Figures are calculated per person, using ownership shares and validity periods.
- **Loans (postponed, #35)** belong to a flat and have one or more borrowers: an owner's own loan, or a joint loan such as one taken by the co-owners of a 50/50 flat. Each borrower has a debt share (basis points, a validity period), which is not assumed to equal their ownership share.
- Each year's loan payment records **interest** and **principal** separately. Interest is deductible (as capital income, see above); principal is not deductible and stays out of the form 7H figures (cash flow and statistics only).
- **A joint loan's interest is deducted by the one who paid it;** if that is unclear or the claims conflict, each deducts half (interest guidance §6.2 for spouses, §6.3 for cohabitants). Other joint borrowers, such as siblings, aren't mentioned, and neither is who deducts the other costs of one owner's own loan on a co-owned flat (see §6).
- The capital income tax estimate uses a fixed 30 % of the rental income after costs (row 2.1 minus rows 2.2–2.5; form 7H itself asks for no profit or loss, so it is never shown as a form 7H value) and is clearly labelled as an estimate. It is given for the own share only, on the year summary page and the PDF's cover. The 34 % above 30 000 € of capital income is mentioned, not modelled. A loss shows no tax, only a note on how it is deducted.

### 4.6 The free tier and Kotivalo Plus

Decided in #89 and #184, built in `add-plus-entitlements`; payments come in #185.

- **Plus is held by a user** and covers every flat its holder owns with a share above 0 %. Everyone with access to a covered flat gets its Plus features there, co-owners and members alike.
- **The free tier records on one flat.** Counted: flats the user owns with a share above 0 %, hasn't archived, and no Plus covers. At the limit, adding a flat and restoring an archived one are refused.
- **Over the limit** (Plus ends, a co-owner's Plus stops covering, another owner gives a share) the flat the user added, restored or chose stays active and the other counted flats are **read-only** for that user: the data, form 7H and the export keep working, recording is refused, nothing is deleted. With no active flat (or several kept from before), the user chooses once; the choice can't be switched, and opens again only when the active flat stops counting. Without Plus an archived flat is read-only too.
- **Storage:** 100 MB free, 5 GB with Plus, receipts and documents together, no file count. A file on a covered flat counts toward each Plus holder covering it; any other file toward its uploader.
- **The same rule for everyone, also existing users** (#184): there is no grandfathering.
- **A member with recording rights** has no plan of their own on the flat: they can record whenever at least one of its owners can (the flat is covered, or it is an owner's active or free flat), and the flat never counts toward the member's free tier. When no owner can record, it is read-only for the member too, and the band says the owners can't record.
- **Email reminders are part of Plus** (#89, #84, built in `add-email-reminders`; Web Push comes in #193). One email a day at most, only when something is new, with one repeat a week later while rent is still unpaid or a deposit return is not recorded: rent late (the day after the due date), tenancy ending (14 days before the last rent day), deposit return due (14-day deadline) and tax season (1 April, the previous year's form 7H figures). They go to every owner of a covered flat, and every member with recording rights, who has the one switch _Muistutukset sähköpostiin_ on (the default) and hasn't archived the flat; a situation older than its window is never sent, so turning reminders on or getting Plus mails nothing old. The email names the flat, the tenant, amounts and dates, because the user sees them in the app too.
- **Reference numbers and rent invoices are part of Plus** (#140, built in `add-rent-invoice`). An owner sets the account the rent is paid to on a tenancy (an own Finnish IBAN and the holder's name), and the tenancy gets a Finnish reference number, random so that it says nothing about the tenancy, kept as long as the tenancy. The Tenancy page then downloads one rent invoice of a period of up to twelve months as a PDF, drawn in the browser and not stored, in the language the user picks: a page for each run of months with the same itemization, each with a credit transfer part and the virtual barcode and bank barcode of the Finance Finland guide (the due date `000000` when a page has several months, so the payer's bank sets a recurring payment's dates). There is no RF form. Owners and members with recording rights download; only an owner sets the account. Without Plus the account and the reference are hidden, and they return with Plus.

## 5. Technical choices

| Part                     | Choice                                                     | Notes                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App framework            | **TanStack Start**                                         | React-based full-stack framework: SSR, typed routing and server functions.                                                                                                                                                                                                                                                                                                                           |
| UI library               | **MUI**                                                    | Kotivalo's colors, Nunito and corner radii in the MUI theme. Components such as the tab bar, sheets, chips and segmented control are built on MUI. MUI's own component text follows the language (`fiFI`, `svSE`, `enUS`), with separate localisation for date pickers. Nunito is self-hosted from npm, so no request goes to Google Fonts.                                                          |
| Languages (i18n)         | **Paraglide JS** (inlang)                                  | Translations are compiled at build time into typed functions (`m.rent_paid()`), so a missing or misspelt key is a compile error, not blank text. Only the messages in use end up in the bundle, which suits Workers. TanStack has an official Paraglide example, and its server middleware detects the language from the request. Translations live in JSON files (`fi.json`, `sv.json`, `en.json`). |
| Hosting                  | **Cloudflare Workers**                                     | TanStack Start runs on Workers with Cloudflare's Vite plugin and Wrangler. Workers does not run a Node environment, so Node-specific dependencies must be avoided. The aim is to stay on Cloudflare's free plans at first, so nothing in the stack should require Workers Paid.                                                                                                                      |
| Database                 | **Cloudflare D1**                                          | SQLite-based. Bound in the Wrangler config (`d1_databases`); server code reads it from the environment (e.g. `env.DB`).                                                                                                                                                                                                                                                                              |
| ORM                      | **Drizzle**                                                | Typed schema and queries on top of D1 (`drizzle(env.DB)`). Migrations are generated with drizzle-kit and applied to D1 with Wrangler.                                                                                                                                                                                                                                                                |
| Authentication           | **Better Auth**                                            | Users and sessions in our own D1 database via the Drizzle adapter. TanStack Start support through its cookies plugin. Sign-in with an email link or one-time code and passkeys; Google and Apple later if needed. On Workers, Better Auth is created per request, because the D1 binding is only available while handling a request.                                                                 |
| Email                    | **Resend**                                                 | Sign-in links, flat invitations and reminders. The free plan (3,000 emails a month, at most 100 a day) covers the start. Called from the Worker over Resend's HTTPS API, with the API key stored as a Worker secret. Sending sits behind a single function so the service can be swapped, for example to Cloudflare Email Service, which needs the Workers Paid plan.                                |
| Files                    | **Cloudflare R2**                                          | Receipts and a flat's documents (leases, financial statements and so on). Bound in the Wrangler config (`r2_buckets`). D1 stores only the file key and metadata. Files are private and are read only through the Worker, with an access check.                                                                                                                                                       |
| Unit and component tests | **Vitest** + **Testing Library**                           | Vitest uses the same Vite config as TanStack Start. The most important things to test are the calculations, as pure functions: the year summary with shares and periods, charges and ownership changing mid-year, income-recognised vs. capitalised financing charges, notice periods and deposit returns.                                                                                           |
| Server-side tests        | **Cloudflare Vitest plugin** (`@cloudflare/vitest-plugin`) | Tests run in the Workers runtime, fully locally (Miniflare): D1 and R2 local, D1 migrations applied to the test database, isolated storage per test file. Works without a Cloudflare account, in CI too. Covers server functions, Drizzle queries, access control and file storage.                                                                                                                  |
| End-to-end tests         | **Playwright**                                             | Key flows in a real browser: email-link sign-in, adding a flat, an entry with a receipt, the year summary and switching language (fi / sv / en).                                                                                                                                                                                                                                                     |

**Implementation principles**

- **Cloudflare is encapsulated.** Everything Cloudflare-specific (bindings, secrets, D1/R2 APIs, Cron Triggers) lives in one platform module (`src/server/platform/`), which gives the rest of the app a per-request context: the Drizzle database, a file storage interface and the email function. Changing hosts then means rewriting that module and the deploy configuration, not the domain logic, UI or tests. An ESLint import rule enforces the boundary. Workers' web-standard APIs (`fetch`, `Request`, Web Crypto) help here, since code written for them runs almost anywhere. The biggest real lock-in is D1's own limits (no interactive transactions, 10 GB per database), handled inside the platform module.
- **Data access goes through repositories**, one per aggregate in each feature folder; nothing else imports the ORM. Changing the ORM then touches only the repositories, and avoiding database-specific SQL keeps a move from SQLite to PostgreSQL to a schema rewrite. Code uses English domain terms from the term bank `i18n/terms.json`; a flat (_asunto_) is a `property` in code, matching the `properties` table.
- **Language is chosen per user** and stored on the user record. Before sign-in it comes from a cookie or the browser language, defaulting to Finnish. In the signed-in app the language is not part of the URL.
- **No hard-coded text.** All UI copy, error messages and emails (sign-in links, invitations, reminders) come from translations, in the recipient's language.
- **Formatting follows the language as used in Finland** via `Intl` (`fi-FI`, `sv-FI`, `en-FI`). Currency is always euro. Finnish and Swedish give `1 234,56 €` and `12.11.2026`; English gives `€1,234.56` and `12/11/2026`. `en-FI` works the same in Node, on Workers and in Chromium.
  - **Amounts and dates** go through one helper module, `formatMoney(cents)` and `formatDate(iso)`, which reads the language from Paraglide (`getLocale()`) and converts cents to euros. Inside a sentence, the formatted value is passed to the message as a parameter: Paraglide's own `number` and `datetime` formatters use the bare language (`sv`, `en`), which gives Swedish ISO dates and US dates.
  - **Inside a sentence**, Paraglide handles `plural` (e.g. "1 flat / 3 flats") and `relativetime` ("10 days ago").
  - No separate library is needed for formatting. For date arithmetic (validity periods, notice periods), something like date-fns can be used.
- Amounts are stored as **integers in cents**.
- Dates in ISO format (`YYYY-MM-DD`). Validity periods as `valid_from` / `valid_to`.
- Percentage shares are stored as integers (e.g. 5000 = 50.00 %) so the total is exactly 100 %.
- The year summary is computed by querying transactions and periods, not stored as precomputed figures.

### 5.1 Way of working: OpenSpec and test coverage

Requirements are written in **OpenSpec**: each capability (e.g. flats, tenancies, entries, ownership, year summary, languages) is its own spec, made of requirements (_Requirement_) and their scenarios (_Scenario_). Changes are made as OpenSpec change proposals, and specs are updated in the same change as the code.

**Test rules**

- **Every scenario has a test.** A scenario is not done until a matching test exists and passes.
- **Every requirement has a Playwright test where feasible.** When a requirement can't sensibly be tested in a browser (e.g. a pure calculation rule or a scheduled job), its scenarios are covered with Vitest, and the reason is noted with the requirement.
- **Traceability:** test names refer to the requirement and scenario, e.g. in Playwright `test.describe('<Requirement>')` with one `test('<Scenario>')` per scenario. Vitest tests use the same naming.
- **Mandatory CI check:** CI compares the requirements and scenarios in the specs with test names. A change cannot be merged if any scenario has no test, or any requirement has no Playwright test and no recorded reason.

### 5.2 Data model draft (D1 + Drizzle)

| Table                                        | Key fields                                                                                                                                                                                                                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `user`, `session`, `account`, `verification` | Better Auth's own tables, part of the Drizzle schema and migrations; `user` also holds locale, color_scheme, reminder_emails (§4.6) and the accepted terms version                                                                                                                         |
| `properties`                                 | id, address, postcode, city, room count, floor area                                                                                                                                                                                                                                        |
| `property_access`                            | property_id, user_id, role (`owner`, `member`), archived_at (when this user archived the flat; hides it from their own views only), kept_active_at (the active flat on the free tier, §4.6)                                                                                                |
| `plus_subscriptions`                         | user_id (primary key), source (`manual` until #185), granted_at; a row means the user has Kotivalo Plus (§4.6)                                                                                                                                                                             |
| `sent_reminders`                             | user_id, property_id, kind (`rent_late`, `tenancy_ending`, `deposit_return`, `tax_season`), subject, first_sent_on, repeated_on; unique per user, kind and subject; deleted after 60 days (§4.6)                                                                                           |
| `property_invitations`                       | property_id, email, invited_by, created, expires (pending only; accepting adds `property_access`)                                                                                                                                                                                          |
| `ownership_periods`                          | property_id, user_id, share (basis points, > 0), valid_from, valid_to, reason (sale / gift / inheritance / division / other; none for the first period)                                                                                                                                    |
| `tenancies`                                  | property_id, tenant name, phone, email, contract type, contract made, valid_from, valid_to (the last day), term_end, due day, notice given by, notice date, deposit (cents, nullable; #30, #93), rent account IBAN, account holder and reference number (nullable, reference unique; #140) |
| `deposit_returns`                            | tenancy_id (unique), returned_on, rent_kept, damage_kept (cents; the amount returned is computed), note, created_by (#93)                                                                                                                                                                  |
| `rent_payments`                              | tenancy_id, month (the rent's month, `YYYY-MM`), amount, paid_on, created_by, deposit_return_id (set for rent kept from a deposit); several per month, never edited, always inside the tenancy's months (#33)                                                                              |
| `recurring_amounts`                          | property_id, kind (rent / maintenance charge / financing charge), amount, valid_from, valid_to                                                                                                                                                                                             |
| `financing_treatments`                       | property_id, treatment (income-recognised / capitalised), valid_from, valid_to                                                                                                                                                                                                             |
| `transactions`                               | property_id, type (income / expense), category (decides the form 7H row and deductibility), amount (positive cents), date, note, created_by, created_at, updated_at                                                                                                                        |
| `receipts`                                   | id, transaction_id (one per entry), R2 key, content type, size, file name, uploaded_by (counts against the storage quota), created_at                                                                                                                                                      |
| `property_documents`                         | id, property_id, tenancy_id (lease only, nullable), kind (lease, financial_statement, charge_notice, minutes, other), name, date, R2 key, mime, size, filename, uploaded_by                                                                                                                |
| `loans`                                      | property_id, name                                                                                                                                                                                                                                                                          |
| `loan_borrowers`                             | loan_id, user_id, share (debt share, adding up to 10000), valid_from, valid_to                                                                                                                                                                                                             |
| `loan_payments`                              | loan_id, year, interest, principal                                                                                                                                                                                                                                                         |

## 6. Open questions

**Technical**

- [ ] Email limits and data: Resend's free plan allows 100 emails a day and 3,000 a month. Resend stores account data, logs and messages (30 days) in the US even when sending from its EU region, so recipient addresses leave the EU: record the transfer and Resend's DPA in the privacy notice. Revisit when usage grows or if EU data residency becomes a requirement. Alternatives behind the same function: Mailjet or Lettermint (EU-only data, free plans) or Cloudflare Email Service (Workers Paid).
- [x] ~~Image handling before storing in R2.~~ Images are resized and compressed **in the browser** before upload (long edge about 2000 px, JPEG or WebP), because server-side processing would need Cloudflare Images (paid) or an image library too large for the Workers Free script limit. The Worker accepts JPEG, PNG, WebP and PDF up to 10 MB, recognised by their first bytes, and stores them as they are. iOS converts HEIC photos to JPEG when a file input accepts `image/*`; check this on a device with the receipts feature.
- [x] ~~Generating recurring entries (rent, charges).~~ Computed on the fly from the validity periods, never generated (#31): correcting an amount afterwards also corrects past months, and no scheduled job is needed. Periods start on the first of a month, and a month's amount is the one in effect on its first day. If the entries list (#32) shows charges, it shows the computed ones next to logged entries without storing them.
- [x] ~~Font weights.~~ Nunito 700 (body text), 800 (labels, buttons) and 900 (headings, amounts), as in the sketches. The one 600 (logo tagline) becomes 700.
- [x] Input borders (`#E6D8C2`, 1.4:1 on white) are below WCAG's 3:1 for the boundary of a form field. Chosen: form fields (the outlined input and the sign-in code boxes) get `#998872` in the light scheme (3.4:1 on white), the role `line.field`; outlined buttons and chips keep the soft `#E6D8C2` as `line.control`, because their text identifies them.

**Product**

- [x] The Statistics screen accounts for ownership shares: it has the same person selector as the year summary (#37).
- [x] ~~The ownership change form in the sketch supports only two owners; it needs to become a free list.~~ It lists everyone with access to the flat (Design canvas: "Omistus ja omistusmuutokset").
- [x] ~~Bank connection and the Kotivalo Plus subscription are suggestions, not decisions.~~ Kotivalo Plus is decided (#89): see §4.6. Pricing and payments come in #185. A bank connection is still a suggestion.
- [x] ~~Swedish and English translations: who translates, and a glossary for tax terms.~~ The term bank `i18n/terms.json` with its sources, the `translate` skill and the `term-critic` agent (#57). Tax terms come from the Tax Administration's Swedish and English pages and the 7H form. No native reviewer is available, so the skill and the critic are the review.
- [x] ~~Confirm `en-FI` locale support in browsers and on Workers.~~ Supported in Node, workerd and Chromium. English uses the `en-FI` format (`€1,234.56`, `05/03/2026`), not Finnish style.
- [x] ~~Language selection has no screen.~~ A light Account page (`/account`: name, email, language, sign out) chooses the language, and a language chosen on the sign-in page also updates an existing account (#27, Design canvas row "Tili ja kieli"). The rest of the Account sketch comes later.
- [ ] Loans have no input screen. The year summary shows no loan interest (it is on the pre-filled return, §4.5) and the data model draft has `loans`, `loan_borrowers` and `loan_payments`, but no sketch collects them.
- [ ] Who deducts the other costs of one owner's own loan on a co-owned flat: the guidance doesn't say. The interest is settled: the one who paid it deducts it (§4.5), so if loans are built, the split belongs to each payment, not to `loan_borrowers` (#35).
- [x] ~~How rent is marked as paid.~~ Payments are recorded per month and give the year summary its gross rent, because rent is taxed when received (§4.2, #25).
- [x] ~~Logging the deposit return later has no screen.~~ The Tenancy page reminds from the last rent day and opens the return page (#93, §4.2).
- [ ] A damage compensation kept from a deposit and the repair paid in another year. The Tax Administration's guidance (§2.1.3) is silent. The app counts the compensation in the year of the return, shows a surplus over that year's annual repairs on the _Not on form 7H_ card and tells the user to check.
- [x] ~~Missing screens: accepting a flat invitation, and the first-run empty state with no flats.~~ Both are on the Design canvas ("Jakaminen ja kutsut") and built; so are the sign-in screens. A passkey option comes with its own issue.
- [ ] The former owner's read-only view of their ownership period is not sketched.
- [x] ~~Expense details shows _Payee_ (Saaja) and _Deductible_ (Vähennyskelpoinen), but `transactions` has neither field.~~ No Payee field (the note covers it); deductibility follows from the category (#23, #32).

**Tax and legal** (to be checked with an expert / the Finnish Tax Administration)

- [x] ~~Structure of form 7H and the per-flat breakdown~~ See §4.5 (#16).
- [x] ~~Treatment of the financing charge (income-recognised / capitalised)~~ See §4.3 (#17).
- [ ] A financing charge partly income-recognised and partly capitalised (a percentage) is allowed but not supported (§4.3).
- [x] ~~Form 7H asks for the housing company's name and Business ID and the apartment number, which flats don't store yet.~~ Flats store them (#118), and the form 7H page shows each, or Add when it is missing (#34).
- [ ] An ownership share that changes during the year: the 7H instructions have one share field per flat, and the app's rule (the share on each payment date) is an inference.
- [x] ~~Notice periods. In the sketch: tenant 1 month, landlord 3 months, or 6 months if the tenancy has lasted over a year.~~ Checked against the Act on Residential Leases, which changed on 1.10.2026: see §4.2 (#18). The End tenancy sketch's hint follows the old law and is updated with #30.
- [x] ~~Capital income tax rate: 30 % applies only up to 30 000 € of capital income and 34 % above it.~~ A fixed 30 %, with the 34 % bracket mentioned in the estimate's note and not modelled; no editable rate in Account (#19, #121). The app sees only rental income, so modelling the bracket would suggest a precision it doesn't have.
- [x] ~~Taxation of an estate of a deceased person~~: a separate taxpayer until distributed, taxed on the deceased's and its own income for the year of death (TVL 17 §); handled with an account of its own and ownership changes, see §4.4 (#20).
- [x] ~~Tax consequences of ownership changes (transfer tax, capital gains)~~: Kotivalo computes neither. Transfer tax is the buyer's one-off payment and capital gains need the purchase and sale price, both outside the rental income; the ownership history is kept. What only Kotivalo knows, the acquisition cost additions (capitalised charges, improvements), is shown per owner (#21, #192).

## 7. Materials

- **[Design canvas](https://claude.ai/artifact/DGX1pDjibhPqZjLUjm8jTb):** logo, splash screen and 13 app screens
- **[Concept film](https://claude.ai/artifact/3R4BejS1VPHvLBa9Lgp3ky)** (motion, 30 s): logo → flats → new entry → statistics → taxes → end card
- **[App showcase](https://claude.ai/artifact/L8WxhFFC52kbtHuD4EGmy4)** (motion, 60 s): screens and transitions with taps

The artifacts are private claude.ai pages; only people they are shared with can open them.

_All names, addresses and amounts in the sketches are made-up examples._
