## 1. The reminders on the year summary page

- [x] 1.1 The term bank with the `translate` skill: the new term *tulonhankkimislaina* with its Swedish and English words and sources, and the definition of `interest` (deducted from capital income), and the two loan fees; reviewed by the `term-critic` agent
- [x] 1.2 The messages in Finnish (design 6), Swedish and English, with the Finnish word in brackets in the last two
- [x] 1.3 `TaxReturnReminders.tsx`, shown by `YearSummaryPage.tsx` after `EstimateCard` for the own share of a finished year (design 1, 2)
- [x] 1.4 Component tests: all six scenarios of "What to remember on the tax return"
- [x] 1.5 Playwright in `e2e/year-summary.spec.ts`: "The reminders of a finished year"
- [x] 1.6 Look at the card at 390 px and 1280 px, in both colour schemes and all three languages
- [x] 1.7 `docs/agents/current-state.md`; `CONCEPT.md`: the year summary's reminders (§4.5), the postponed loans with who deducts a joint loan's interest (§4.5, §6), and the screen table, which says that the year summary shows loan interest

## 2. The user guide

- [x] 2.1 With the `generate-user-guides` skill, `vuosiyhteenveto` in fi, sv and en: a short section on the reminders, citing the new requirement
- [x] 2.2 `pnpm guide:check` passes, and the page is captured with a fresh `GUIDE_DEMO_TAG` and looked at in all three languages

## 3. The full run and the archive

- [x] 3.1 `pnpm check:traceability` and the full `pnpm test` pass locally; CI is green on the last push
- [x] 3.2 The `pr-review` skill, and its findings handled
- [x] 3.3 `openspec archive add-own-costs-reminder` as the PR's last commit
