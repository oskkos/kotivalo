## 1. The terms, the figures and the figure an increase used in the data model

- [x] 1.1 `src/server/db/schema.ts` (design.md, decisions 1, 2 and 5):
  - `rentIncreaseTerms` (`rent_increase_terms`) with the `CHECK` that the values match the method
  - `indexFigures` (`index_figures`), primary key `(series, month)`
  - `indexMonth` and `indexFigure` on `tenancyRents`, nullable
  - `pnpm db:generate`, and commit the migration: two `CREATE TABLE` and two `ALTER TABLE … ADD`
- [x] 1.2 `features/rent-increases/terms.repository.server.ts`: `rentIncreaseTermsRepository(db)` with `forTenancies(ids)`, `upsert(terms)` returning whether it added or edited, and `remove(tenancyId)`
- [x] 1.3 `features/rent-increases/index-figure.repository.server.ts`: `indexFigureRepository(db)` with `all(series)`, `latest(series)` and `upsert(series, figures)`, chunked under D1's bound parameter limit through `atomically()`
- [x] 1.4 `tenancy.repository.server.ts`: the rent periods read `indexMonth` and `indexFigure`, and `setRent` writes them for a new period when given; a correction writes none
- [x] 1.5 Workers tests:
  - `terms.repository.server.test.ts`: under "A tenancy's rent increase terms", "Index terms are stored" and "Percentage terms keep no index values" at the repository level, and the `CHECK` refusing a half-written row
  - `index-figure.repository.server.test.ts`: upsert replaces a month's figure, and more rows than one statement takes
  - `tenancy.repository.server.test.ts`: a new period with the index figure, a correction without one
  - `property.repository.server.test.ts`: `rent_increase_terms` in `CHILD_TABLES` and `fill` ("The terms go with the tenancy" for the flat's deletion); the tenancy removal test of `tenancies.server.test.ts` gets terms too
- [x] 1.6 Docs: `CONCEPT.md`, the data model (the two tables and the two columns); `docs/agents/current-state.md` (the tables and the repositories)
- [x] 1.7 `pnpm check:changed`, then commit `feat(rent-increases): store rent increase terms and index figures`

## 2. Index figures from Statistics Finland

- [x] 2.1 `src/server/index-figures/index-figures.ts`: `IndexSource`, `IndexFigure`, `IndexError` (`unavailable`, `invalid`) and the series `cost_of_living_1951` (decision 4)
- [x] 2.2 `src/server/index-figures/json-stat.ts`: parse a JSON-stat2 answer to `IndexFigure[]`; no months or a non-integer figure is `invalid`
- [x] 2.3 `src/server/index-figures/fixed-figures.ts`: the real figures 2015-01 to 2026-11 read from the API once, with the source, the table and CC BY 4.0 in a comment
- [x] 2.4 `platform/index-source.server.ts`: `statfin` (`STATFIN_URL`, `POST`, 5 s timeout, no retry, `top` or all months) and `fixed` (honouring `x-test-index: fail` only where `testHooksOpen()`), chosen by `INDEX_SOURCE`; `indexSource` in the request context (`context.server.ts`)
- [x] 2.5 `wrangler.jsonc`: `INDEX_SOURCE` at the top level (`fixed`), in `env.production` and `env.staging` (`statfin`) and in `env.demo` (`fixed`); `pnpm cf-typegen`; `src/wrangler-config.test.ts` checks production and the demo
- [x] 2.6 `features/rent-increases/index-figures.server.ts`: `figuresFor(deps, today)` with the publication rule, the hourly `consumeLimit`, the upsert, and the log lines `rent_increase.index_fetched`, `rent_increase.index_fetch_failed` and `rent_increase.index_response_invalid`; the `fixed` source is read without the cache (decision 5). The three events in `NOT_RECORDED` with their reason
- [x] 2.7 Tests:
  - unit, `json-stat.test.ts`: an answer from the API (saved as a fixture), no months, a decimal figure
  - unit: the latest month that should be published by a date (13th and 14th of a month, January)
  - Workers, `index-figures.server.test.ts`, under "Cost-of-living index figures", with a fake source: "Figures kept are used", "A new month is read once published", "A late publication is not asked for again within the hour", "A failure keeps the figures" and "An answer of an unexpected shape", asserting the log lines with `createCaptureLogger()`
  - Workers, `index-source.server.test.ts`: `statfin` with an injected `fetch` (the request's body and URL, a timeout, a 5xx), `fixed` and its test header
- [x] 2.8 Docs: CLAUDE.md, the platform list (index figures behind `IndexSource`, `INDEX_SOURCE`, the test header); `docs/agents/current-state.md`; README, a short section "Index figures" (the source, the licence, what an `invalid` alert means)
- [x] 2.9 `pnpm check:changed`, then commit `feat(rent-increases): read cost-of-living index figures from Statistics Finland`

## 3. The calculation and the terms' schema

- [x] 3.1 `features/rent-increases/suggestion.ts`: `indexSuggestion` and `percentageSuggestion` with the formula parts, rounding in integers (decision 3)
- [x] 3.2 `features/rent-increases/next-review.ts`: `nextReviewDate(terms, tenancy, rentStarts, today)`
- [x] 3.3 `features/rent-increases/schemas.ts`: the terms' Zod schema with the reason codes, the percentage through `parseDecimal` to basis points, the reference rent to cents, the reference month as `YYYY-MM` to the month's first day, and the values of the other methods dropped
- [x] 3.4 Unit tests:
  - `suggestion.test.ts`, under "The suggested rent from the index": the five scenarios; under "The suggested rent from a percentage": "Three percent"; and the bound on exact integer rounding
  - `next-review.test.ts`, under "The next review date": the four scenarios
  - `schemas.test.ts`, under "A tenancy's rent increase terms": "A percentage over 20 is refused", "A reference month in the future is refused", "A point figure with decimals is refused", and the first year's limits
- [x] 3.5 `pnpm check:changed`, then commit `feat(rent-increases): compute the suggested rent and the next review`

## 4. Server functions, the change history and the data export

- [x] 4.1 Terms in the term bank with the `translate` skill: the rent increase, the rent increase terms, the cost-of-living index, the review month, the reference month and the point figure, then a `term-critic` review of the diff
- [x] 4.2 `src/lib/reasons.ts`: `increase_first_year_invalid`, `increase_reference_month_invalid`, `increase_figure_invalid` and `increase_percentage_invalid` as `FieldReason`s, with their messages in fi, and sv and en with the `translate` skill
- [x] 4.3 `features/rent-increases/rent-increases.server.ts` and `functions.ts` (decision 6): `getRentIncrease` (GET), `setRentIncreaseTerms` and `removeRentIncreaseTerms` (POST, `recordOnFlat`, `recordChange` with `rent_increase.terms_added`, `rent_increase.terms_edited` and `rent_increase.terms_removed`)
- [x] 4.4 `tenancies.server.ts` and `functions.ts`: `setTenancyRent` takes `indexMonth`, looks the figure up through `figuresFor` and stores it on a new period only
- [x] 4.5 The change history (decision 8): the three kinds with the tenancy as their record, read as *Korotusehto lisätty*, *Korotusehtoa muokattu* and *Korotusehto poistettu*, and their labels in `muutokset.csv`; messages in fi, and sv and en with the `translate` skill
- [x] 4.6 The data export: the terms' columns in `vuokrasuhteet.csv` and the index columns in `vuokrat.csv`, with their headers in fi, sv and en
- [x] 4.7 Workers tests:
  - `rent-increases.server.test.ts`, under "Setting rent increase terms": the server half of "Adding index terms" and "Removing the terms", "A member without recording rights can't set terms", "Another flat's tenancy is not found for terms" and "Setting terms is logged"; `getRentIncrease` with figures and with `unavailable`
  - under "A tenancy's rent increase terms": the server's refusals of the schema's reasons, and "The terms go with the tenancy" for a removed tenancy
  - `tenancies.server.test.ts`, under "The index figure an increase used": "A raise from the suggestion stores its figure", "A correction stores no figure" and "Undoing removes the figure"
  - the change history's tests: "Rent increase terms are recorded", with how it reads
  - `export.server.test.ts`, under "Rent increase terms in the data export": the three scenarios
- [x] 4.8 Docs: `docs/privacy/record-of-processing.md`, the tenancy data line names the increase terms; `docs/agents/current-state.md` (the functions, the kinds, the export's columns)
- [x] 4.9 `term-critic` review of the message diff of 4.2, 4.5 and 4.6; `pnpm check:changed`, then commit `feat(rent-increases): set rent increase terms on the server`

## 5. The card and the terms form

- [x] 5.1 `features/rent-increases/RentIncreaseCard.tsx` and its place in `TenancyCards.tsx`, below the rent card, in the right column from `lg`, on the Tenancy page and the page of another tenancy (decision 7)
- [x] 5.2 `features/rent-increases/RentIncreaseTermsForm.tsx`: the review month, the first year, the method, and the index's or the percentage's fields; the figure and the reference rent following the reference month until edited; Statistics Finland's figure beside a differing one; the figures-unavailable text; *Tallenna korotusehto*; *Poista korotusehto* with its confirmation
- [x] 5.3 The route `tenancy/$tenancyId/increase` (loader: `getTenancy` and `getRentIncrease`, redirecting those who can't record to the tenancy's page) and its `form` entry in `flat-pages.ts`
- [x] 5.4 Messages in fi (the card, the form, the series' name, "Lähde: Tilastokeskus"), and sv and en with the `translate` skill, then a `term-critic` review of the diff
- [x] 5.5 `e2e/support/`: a helper to set rent increase terms through the form, listed in `support/README.md`
- [x] 5.6 Component tests: `RentIncreaseCard.test.tsx` ("The card with a percentage" and "An ended tenancy shows its terms without a next review", which need dates a browser test can't fix) and `RentIncreaseTermsForm.test.tsx` (the defaults and the prefill following the reference month)
- [x] 5.7 Playwright, `e2e/rent-increases.spec.ts`:
  - under "The rent increase card on the tenancy page": "The card with index terms", "The card without terms", "A member with recording rights edits the terms" and "A member without recording rights only sees"
  - under "Setting rent increase terms": "Adding index terms", "A lease figure that differs from the statistics", "The figures can't be read" (with `x-test-index: fail`) and "Removing the terms"
  - `e2e/wide-screen.spec.ts`: "The rent increase card under the rent card on a laptop"
- [x] 5.8 Docs: `CONCEPT.md` §3, the screens table (the card and the form); `docs/agents/current-state.md`
- [x] 5.9 Run `e2e/rent-increases.spec.ts` and `e2e/wide-screen.spec.ts` locally, then `pnpm check:changed`, then commit `feat(rent-increases): show and set a tenancy's rent increase terms`

## 6. The suggestion in the rent form

- [x] 6.1 The rent form's route loads `getRentIncrease`, and `TenancyRentForm.tsx` renders `RentSuggestion.tsx` above the amount: the options, their amounts, percents and formulas, the upper limit's mark, the source and the latest month, the note that the owner decides, the no-room text and the figures-unavailable text (decision 7)
- [x] 6.2 Choosing an option fills the amount and an empty date with the next review date; editing the amount chooses *Muu summa*; saving sends `indexMonth` while the index suggestion is shown
- [x] 6.3 Messages in fi, and sv and en with the `translate` skill, then a `term-critic` review of the diff
- [x] 6.4 Component tests in `TenancyRentForm.test.tsx`, under "The suggestion in the rent form": "Typing another amount", "Other terms show no suggestion" and the default when only the whole change is offered
- [x] 6.5 Playwright in `e2e/rent-increases.spec.ts`, under "The suggestion in the rent form": "The index suggestion fills in the form", "Choosing the whole change", "The percentage suggestion" and "No room for an increase is said"
- [x] 6.6 Docs: `CONCEPT.md` §3, the *Change rent / charge* row (the suggestion); `docs/agents/current-state.md`
- [x] 6.7 Run `e2e/rent-increases.spec.ts` and `e2e/tenancies.spec.ts` locally, then `pnpm check:changed`, then commit `feat(rent-increases): suggest the new rent in the rent form`

## 7. The user guide

- [ ] 7.1 With the `generate-user-guides` skill, a new page `vuokrankorotus.mdx` and its `sv/` and `en/` pages, with a capture script: the card, the terms form with the index, the figure that differs, and the suggestion in *Muuta vuokraa*; citations of "The rent increase card on the tenancy page", "Setting rent increase terms" and "The suggestion in the rent form"; a link from `vuokralainen.mdx` and its pages
- [ ] 7.2 The guide's demo data (`docs/guide/capture/demo-data.ts`): index terms on one demo tenancy
- [ ] 7.3 List the requirements no page cites ("A tenancy's rent increase terms", "The next review date", "Cost-of-living index figures", "The suggested rent from the index", "The suggested rent from a percentage", "The index figure an increase used", "Rent increase terms in the data export") in `docs/guide/not-in-guide.json` with their reasons, unless a page cites them
- [ ] 7.4 Run `pnpm guide:check`, and capture the new page with a fresh `GUIDE_DEMO_TAG`
- [ ] 7.5 Commit `docs(guide): rent increase terms and the suggested rent`

## 8. Review and archive

- [ ] 8.1 Push, read CI (`gh pr checks`) and fix every failure in one go
- [ ] 8.2 Before archiving, read `pnpm check:traceability`'s report for this change: it lists the change's missing scenario tests only as pending
- [ ] 8.3 Run the `pr-review` skill and handle its findings
- [ ] 8.4 `openspec archive add-rent-increase-terms` as the PR's last commit, `docs(openspec): archive add-rent-increase-terms`
