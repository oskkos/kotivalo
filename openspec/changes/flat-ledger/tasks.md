## 1. The ledger's rows and totals (pure)

- [x] 1.1 `src/features/ledger/ledger.ts`: `ledgerOfYear({ items, outside, entries, tenancies, year, today })` per design.md ("A pure module groups the items"): months newest first up to the current month, each month's rows (payments and entries by date, deposit damage, then the month items), `counted`, `kind`, `computed`, `mark`, the month's income, costs and net, `vacant` with `vacantMonth()`; the year's tenths and remainders; the year's improvement entries in their months at full amount, not counted; the source of each row (`ledgerLink()` per the table in design.md)
- [x] 1.2 `ledger.test.ts` with items built by `flatItems()` for the holder `whole` (not by hand), under `describe('The income and costs page')` and `describe('What the income and costs page leaves out of the costs')`: "A month on the income and costs page", "Vacant months on the income and costs page", "A rent payment from the deposit on the income and costs page", "A capitalised financing charge on the income and costs page", "An improvement on the income and costs page", "An earlier year's improvement on the income and costs page", "An improvement added to the acquisition cost on the income and costs page", "Deposit damage on the income and costs page", "Each row opens its source" (the rows' links)
- [x] 1.3 `pnpm check:changed`, commit `feat(ledger): group a flat's year into months of income and costs`

## 2. The read and its server function

- [x] 2.1 `src/features/year-summary/year-summary.server.ts`: `loadWholeFlatYear(deps, propertyId, year?)` per design.md: the flats with access (archived included, no former ones), `loadInputs()` for the flat, `flatItems()` and `flatYear()` for the holder `whole`, the input's entries and tenancy dates, the years offered and the chosen year (the current year by default, clamped)
- [x] 2.2 `src/features/ledger/ledger.server.ts` `getLedgerView(deps, propertyId, year?)`: the view (address, years, year, `ledgerOfYear()`, the totals from the rows, the capitalised sum, the damage not counted, the treatment-not-set months) or not found; `functions.ts` `getLedger` (GET, `propertyRefInput` with an optional year) with the year summary's deps
- [x] 2.3 `ledger.server.test.ts` (Workers): "The year's totals on the income and costs page" (the totals equal `loadFlatYear(…, 'whole')`'s rows 2.1 and 2.2–2.5), "Choosing a year on the income and costs page", "A member sees the income and costs", "A year without income or costs", "Another user can't open the income and costs page", "A former owner can't open the income and costs page", "Deposit damage over the annual repairs on the income and costs page", "A financing charge without a treatment on the income and costs page"
- [x] 2.4 `pnpm check:changed`, commit `feat(ledger): read a flat's whole year for the income and costs page`

## 3. The page

- [x] 3.1 Messages in fi, sv and en (the `translate` skill, then the `term-critic` agent on the diff): the title *Tulot ja kulut*, the year's income, costs and net result (*Nettotulos*, the term bank's `netResult`), a month's sums, *Laskettu* and the footnote, *Rahastoitu*, the improvement marks (tenths, acquisition cost) and the tenth line (*N/10*), paid from the deposit, the damage kept and the damage not counted, the treatment missing with its link, the empty year, the back label and the page title
- [x] 3.2 `src/features/ledger/LedgerPage.tsx` per design.md ("The page"), with `VacantMark`, `YearChoice` and the existing labels; every root in `<Page width="page">`; the route `src/routes/_authed/properties/$propertyId/ledger.tsx` (`validateSearch` with `year`, loader `getLedger`, not found view)
- [x] 3.3 `LedgerPage.test.tsx`: the totals card, a month with its rows and sums, *Laskettu*, the marks of rows not counted, the tenths under the year, the empty year, the links' targets
- [x] 3.4 `e2e/ledger.spec.ts` under "The income and costs page": "A month on the income and costs page", "Each row opens its source", "Choosing a year on the income and costs page" (a flat owned from last year so the test doesn't age), and an axe scan (`checkAccessibility`); under "What the income and costs page leaves out of the costs": "A capitalised financing charge on the income and costs page" through the charge amounts page; e2e helpers in `e2e/support/` if new (`openLedger`), listed in its README; run `pnpm test:e2e e2e/ledger.spec.ts`
- [x] 3.5 Update `docs/agents/current-state.md` (a ledger entry: the page, `ledger.ts`, `loadWholeFlatYear`)
- [x] 3.6 `pnpm check:changed`, commit `feat(ledger): show a flat's income and costs month by month`

## 4. The link on the flat details page

- [ ] 4.1 `FlatDetailsPage.tsx`: the link row *Tulot ja kulut* at the bottom of the latest entries section (design.md, "The link on the flat details page"); messages if a new key is needed
- [ ] 4.2 `FlatDetailsPage.test.tsx`: the link's target; `e2e/flat-details.spec.ts` under "The flat details page": "The flat details page opens the income and costs page"; run that spec
- [ ] 4.3 Update `docs/agents/current-state.md` (the flat details page)
- [ ] 4.4 `pnpm check:changed`, commit `feat(properties): link the income and costs page from the flat details page`

## 5. User guide

- [ ] 5.1 With the `generate-user-guides` skill: a new page `tulot-ja-kulut-kuukausittain.mdx` with `sv/` and `en/` pages, citing "The income and costs page" and "What the income and costs page leaves out of the costs" (`pnpm guide:hash ledger`), in the sidebar (`docs/guide/lib/sidebar.ts`) and the front page's list; its capture script `docs/guide/capture/tulot-ja-kulut-kuukausittain.capture.ts`; refresh the citation of "The flat details page" (`pnpm guide:hash properties`) and mention the link where the flat details page is described
- [ ] 5.2 `pnpm guide:check`; capture the new page locally with a fresh `GUIDE_DEMO_TAG` and look at its screenshots in each language; commit `docs(guide): the income and costs page`

## 6. Review and archive

- [ ] 6.1 Push; CI green on the last push (`gh pr checks`)
- [ ] 6.2 Run the `pr-review` skill and fix its findings
- [ ] 6.3 `openspec archive flat-ledger`, commit `docs(openspec): archive flat-ledger`
