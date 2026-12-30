## 1. Compare on the document's date

- [x] 1.1 `treatment.ts`: compare with the period in effect on `formMonth(from, ownedFrom)` when the reading gives a start date, and with the latest period otherwise; add the status `between` and the fields `compared`, `comparedOn` and `historyFrom` (design.md, decisions 1–3); keep `month` only for `set` and `change`
- [x] 1.2 `treatment.test.ts`: the renamed scenario "Without a start date the latest period is compared" and the new ones ("A start date in the latest period is compared with it", "A start date matching an earlier period", "A start date before the first period", "A start date between two periods is not offered", "A start date between two periods that matches"), plus a day in a gap between periods (no period: `set`)
- [x] 1.3 `ChargeInvoiceCard.tsx` (`TreatmentPart`): the compared period's line, or no treatment on that month; the latest period's line when it is not the compared one; the `between` text with both dates and no button
- [x] 1.4 Messages in `messages/fi.json` for the new lines and the `between` text, then Swedish and English with the translate skill (term-critic review of the diff)
- [x] 1.5 `ChargeInvoiceCard.test.tsx`: the part for `same` with a later latest period, `set` on a month before the first period, and `between`
- [x] 1.6 `e2e/charge-invoice-reading.spec.ts`: rename "The latest period is the one compared" where it is tested, and add "A start date before the first period", "A start date between two periods is not offered" and "Saving a date before the first period leaves nothing to offer" with the capture answer `charge_notice_capitalised` (capitalised from `2027-01-01`) on a flat whose treatment periods are set by hand first; run the spec once
- [x] 1.7 `docs/agents/current-state.md`: the comparison on the document's month and the status `between`
- [x] 1.8 `pnpm check:changed`, commit `fix(charge-invoice-reading): compare a document's treatment on its own date`

## 2. User guide

- [x] 2.1 `docs/guide/src/content/docs/dokumentit.mdx` and its `sv/` and `en/` pages: the part compares on the document's month when it gives one, shows the latest treatment too, and offers no button for a date between two changes; new hashes from `pnpm guide:hash charge-invoice-reading` (the `generate-user-guides` skill)
- [x] 2.2 `pnpm guide:check`, commit `docs(guide): a document's treatment compared on its own date`

## 3. Review and archive

- [x] 3.1 After the last push, read CI's result (`gh pr checks`) and fix every failure in one push
- [x] 3.2 Run the `pr-review` skill and handle its findings
- [x] 3.3 `openspec archive treatment-on-document-date` as the PR's last commit (`docs(openspec): archive treatment-on-document-date`)
