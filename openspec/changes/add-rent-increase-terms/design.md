## Context

A tenancy's rent is a sequence of periods (`tenancy_rents`), changed in *Muuta vuokraa* (`TenancyRentForm.tsx`, `setTenancyRent` in `tenancies.server.ts`) behind `recordOnFlat`. Nothing stores what the lease says about increases, and nothing in Kotivalo reads data from an outside service on its own except the AI, email, push and payment providers, each behind an interface in `src/server/` with its adapter in `platform/`.

The exploration of #261 on 2026-12-30 settled the product rules this design builds on:
- Index terms are the most common in the leases in use, with a fixed reference point (month and point figure) and a yearly review on a fixed date. A fixed percentage a year of the previous year's rent also occurs.
- The default suggestion is the latest year's change, so that years without an increase don't add up to one large increase. The whole change since the reference point is shown beside it as the lease's upper limit. The reference point never moves by itself.
- The index is the cost-of-living index 1951:10=100. A lease figure checked against the statistics was a mistyped 2326 for 2316, so the form shows both.
- The amended Act on Residential Leases (531/2026) asks for a written notice at least a month ahead and forbids collecting an increase retroactively. That is #370's: this change only stores the terms and suggests the amount.

Statistics Finland's PxWeb API: `POST https://pxdata.stat.fi/PxWeb/api/v1/fi/StatFin/khi/11xl.px`, variables `timeperiod_m` (`2026M11`) and `contentscode` (one value, `khi-pisteluku`), JSON-stat2 answers, 30 calls in 60 seconds, CC BY 4.0 with "Lähde: Tilastokeskus". A month is published on the 14th of the next month at 8.00. Tried on 2026-12-30 without a key.

## Goals / Non-Goals

**Goals:**
- Store a tenancy's increase terms and show them to everyone with access.
- Suggest the new rent in *Muuta vuokraa* with the formula shown, and never count the same index rise twice.
- Read the index figures without making the forms depend on Statistics Finland being up, and without any outside call in local development, tests, CI or the demo.

**Non-Goals:**
- The reminder, the notice to the tenant and anything about the legal notice time (#370).
- Other indices, a minimum increase, a fixed base that moves with every increase, a percentage of something other than the current rent.
- Copying the terms to the flat's next tenancy, and the lease PDF (#341).
- Changing what *Muuta vuokraa* accepts: the suggestion only fills in the form.

## Decisions

### 1. The terms in a table of their own

`rent_increase_terms`: `id()`, `tenancy_id` (unique, references `tenancies` with `ON DELETE CASCADE`), `review_month` (integer 1–12), `first_year` (integer), `method` (text enum `index` | `percentage` | `other`), `percentage` (`basisPoints()`, null unless `percentage`), `reference_month` (`isoDate()`, the month's first day, as `tenancy_rent_exceptions.month`), `reference_figure` (integer), `reference_rent` (`cents()`), the three null unless `index`, and `created_by`, `created_at`, `updated_at`. A `CHECK` that the values match the method keeps a half-written row out.

Editing overwrites the row. The terms are a record of what the lease says, like the due day, not a value in force over time: changing them doesn't change any stored rent, and the domain rule against overwriting is about the amounts in force (rent, charges, shares). An edit is recorded in the change history.

*Alternative: columns on `tenancies`.* Seven nullable columns on an already wide table, which every tenancy read would carry. A table of its own is read only where the terms are shown, and its cascade is a line in the flat deletion test (`CHILD_TABLES`).

### 2. The figure an increase used, on the rent period

`tenancy_rents` gets `index_month` (`isoDate()`, the month's first day) and `index_figure` (integer), both nullable. The suggestion compares the latest figure with the later of the month a year before and the stored month (spec, "The suggested rent from the index"). This is what keeps a rise from being counted twice when an increase was made at another time of the year than the review, or with a month other than the usual one.

The columns are on the period, so undoing the change deletes the figure with it, and correcting a period's start (which replaces the period's amount but is not a new increase) writes none.

*Alternative: infer the month from the period's start* (e.g. the review date minus two months). Wrong whenever the owner gave the notice earlier or later, and invisible: the suggestion would silently overlap or skip months.

### 3. The calculation is a pure module

`features/rent-increases/suggestion.ts`: `indexSuggestion({ currentRent, terms, latest, yearEarlier, previous })` returns `{ latestYear?, wholeChange?, noRoom }` with each amount's formula parts, and `percentageSuggestion(currentRent, basisPoints)`. `next-review.ts`: `nextReviewDate(terms, tenancy, rentStarts, today)`. Neither reads the database.

Rounding is to the cent, halves up, in integers: `floor((2 × rent × numerator + denominator) / (2 × denominator))`. With a rent under 10 000 000 cents and figures under 100 000 the product stays under 2⁵³, so `number` is exact; a unit test pins the bound.

The "current rent" is the amount of the tenancy's latest rent period, the one a new change would follow; a one-off month doesn't count.

### 4. Index figures behind a portable interface

`src/server/index-figures/index-figures.ts`: `IndexSource { read(series, since?): Promise<IndexFigure[]> }` with `IndexFigure { month: IsoDate; figure: number }` and `IndexError` (`unavailable`, `invalid`). The context gets `indexSource`. One series for now, `cost_of_living_1951`, named so a later index is a new value.

`platform/index-source.server.ts` picks the source by the new var `INDEX_SOURCE`:
- `statfin` (production and staging): `POST` to the constant `STATFIN_URL`, a 5 s timeout and no retry; `filter: 'top'` for the latest months, or all months when nothing is kept. The JSON-stat2 parsing is a pure function in `src/server/index-figures/json-stat.ts`, so it is tested without a network; an answer without months or with a non-integer figure is `invalid`.
- `fixed` (local development, tests, CI, the demo): a committed table of the real figures from 2015-01 to 2026-11 (`src/server/index-figures/fixed-figures.ts`, with the source and licence in a comment), so the e2e tests, the guide's screenshots and the demo show real numbers. Where the test hooks are open, the header `x-test-index: fail` makes it fail, for the e2e scenario of figures that can't be read.

The var goes in all four places of `wrangler.jsonc`, and `src/wrangler-config.test.ts` checks that production uses `statfin` and the demo `fixed`. The demo has no outside service, and its database is read-only, so the cache (decision 5) is never written there.

*Alternative: commit the figures and update them with a monthly workflow*, as the tax guidance is. Every month's figure would need a PR and a deploy, and a late merge would leave the suggestion a month behind exactly when owners use it.

### 5. A cache in D1, refreshed when needed

`index_figures`: `series`, `month` (`isoDate()`), `figure` (integer), primary key `(series, month)`. Not a flat's data: no cascade, not in the data export, not in the change history.

`features/rent-increases/index-figures.server.ts`, `figuresFor(deps, today)`:
1. Read the kept figures of the series.
2. If the latest kept month is older than the latest month that should be published by today (the month before last before the 14th, last month from the 14th), and `consumeLimit(db, 'index:cost_of_living_1951', { windowSeconds: 3600, max: 1 })` allows, read from the source: all months when nothing is kept, otherwise the latest 24, so a revision of a recent month is picked up. Upsert them with `atomically()`, 50 rows a statement (D1's bound parameter limit, with the series as text): the first read of about 900 months is 19 statements, so the page load stays under D1's 50 queries an invocation.
3. A source failure keeps the kept figures (`warn`, or `error` for `invalid`, spec "Cost-of-living index figures"). A failed save is logged on its own (`rent_increase.index_save_failed`, `error`), and the form still gets the figures read.

Only the `statfin` source is cached; the `fixed` source is read directly, so tests don't depend on the cache's state and the read-only demo never writes.

The figures are read in a GET server function, so a GET may write the cache. It changes no user's data or session, so the rule that such changes are POSTs doesn't apply; the hourly limit keeps the writes rare.

*Alternative: a scheduled job.* It would need a cron (the account has 5, the app uses 2), a completion line and a monitor entry, to keep figures that only a form reads. Reading on demand costs a form that opens on the 14th one call.

### 6. Server functions

In `features/rent-increases/functions.ts`, all behind `recordOnFlat` for writes and the flat's access check for reads:
- `getRentIncrease` (GET): the tenancy's terms, the figures the forms need (the latest month and figure, the month a year earlier, the latest period's stored figure, the reference month's figure for the terms form) or `figures: 'unavailable'`, and `canRecord`. The rent form's and the terms form's loaders call it beside `getTenancy`.
- `setRentIncreaseTerms` (POST): validates with the shared Zod schema (`schemas.ts`), upserts, then `recordChange(deps, 'rent_increase.terms_added' | 'rent_increase.terms_edited', …)`.
- `removeRentIncreaseTerms` (POST): deletes, then `recordChange(deps, 'rent_increase.terms_removed', …)`; a tenancy without terms is a no-op that succeeds.

`setTenancyRent` takes an optional `indexMonth`: the month of the latest figure the form showed. The server looks the figure up in the kept figures (or the fixed source) and stores both on the new period when the change is a new period (not a correction) and the figure is found; otherwise nothing. The browser never sends a figure, so a tampered request can't store a wrong one.

Reasons: `increase_first_year_invalid`, `increase_reference_month_invalid`, `increase_figure_invalid` and `increase_percentage_invalid` are `FieldReason`s; `amount_invalid` is reused for the reference rent.

### 7. The UI

- `features/rent-increases/RentIncreaseCard.tsx`, placed by `TenancyCards.tsx` below the rent card on both tenancy pages (right column from `lg`, spec delta of `tenancies`). It follows the rent invoice card's layout.
- `features/rent-increases/RentIncreaseTermsForm.tsx` at the new route `tenancy/$tenancyId/increase`, listed in `flat-pages.ts` as a `form`. The method is a `ChoiceField`; the reference month uses `MonthField`, the review month a select of month names, the first year a `TextField`. The figure and the reference rent follow the reference month (`stateEditedRef`, as the occupants follow the tenants) until edited. *Poista korotusehto* opens a confirmation dialog, *Peru* / *Poista*.
- `TenancyRentForm.tsx` gets a `suggestion` prop and renders `RentSuggestion.tsx` above the amount: radio options, each with its amount, percent and formula, "Lähde: Tilastokeskus" and the latest month. Choosing fills the form's fields through `form.setFieldValue`; an edit of the amount sets *Muu summa*.

### 8. Logging and the change history

`rent_increase.terms_added`, `rent_increase.terms_edited` and `rent_increase.terms_removed` go through `recordChange` with the tenancy as the record, read as *Korotusehto lisätty*, *Korotusehtoa muokattu* and *Korotusehto poistettu* with the tenants' first names, opening the tenancy's page. `rent_increase.index_fetched` (`info`, the latest month), `rent_increase.index_fetch_failed` (`warn`, the failure), `rent_increase.index_response_invalid` (`error`) and `rent_increase.index_save_failed` (`error`) are not changes of a flat and go in `NOT_RECORDED` with that reason.

## Risks / Trade-offs

- [Statistics Finland changes the API or the table] → `invalid` answers (an unexpected shape, or 400, 404 and 410, which a moved table or a renamed variable gives) log `error`, which raises an alert through the monitor; the forms keep working with the kept figures and the typed reference figure.
- [Cloudflare's outgoing addresses are shared, so the API's per-address limit may already be used by others] → at most one call an hour from Kotivalo, and a refused call is a `warn` and the kept figures.
- [A figure read but not kept, because the write to D1 failed] → a rent saved from that suggestion within the hour stores no index figure, and the next suggestion compares with the month a year earlier. Accepted: it takes two rare things at once, the failed write logs `error`, and a figure sent by the browser is never trusted.
- [The suggestion is read as legal advice] → the form says the suggestion follows the terms as entered, and the amount is always the owner's to choose. The texts are checked with the `translate` skill and the term critic, and the lease's own terms stay the owner's.
- [The latest-year default gives less than the lease allows] → the whole change is always shown beside it as the upper limit, so the owner sees what they leave unasked.
- [A figure revised more than 24 months back stays as kept] → the reference figure is the owner's own anyway; the latest year compares recent months, which are re-read.
- [Index figures in the fixed table drift from reality in the demo] → the form names the latest month used, so the demo shows `2026-11` plainly.

## Migration Plan

One migration: `CREATE TABLE rent_increase_terms`, `CREATE TABLE index_figures` and two `ALTER TABLE tenancy_rents ADD`. Nothing is dropped or renamed, so the previous version keeps working after a rollback, and the new tables are simply unused by it. No backfill: existing tenancies have no terms. `INDEX_SOURCE` is a var, not a secret, so nothing has to be set before the merge.

## Open Questions

- The words in Swedish and English (*elinkustannusindeksi*, *tarkistuskuukausi*, *vertailukuukausi*, *pisteluku*, *vuokrankorotus*): researched with the `translate` skill during the implementation.
