## 1. The prompt, the answer and the checks

- [x] 1.1 `instructions.ts`: the prompt with the two changes of design.md, decision 1, word for word; `summary` and `dates` in `chargeInvoiceAnswer` (each list `.nullable().catch(null)`) and in the strict JSON Schema; the header comment names the test of 2026-12-26.
- [x] 1.2 `stored-reading.ts` (or `summary.ts`): `StoredPoint`, `StoredDate`, `summary` and `dates` in `storedReadingSchema` with `.default(null)`, `NOTHING_FOUND` with both `[]`; the pure `toSummary` of decision 3, and `toStoredReading(answer, pages)` calling it; `orderDates` for the card (decision 5).
- [x] 1.3 The capture's answers in `platform/ai.server.ts` (decision 8): `summary: []` and `dates: []` on every answer, the points on `charge_notice` and `minutes`, the new `notice_dates`; CLAUDE.md's list of `x-test-reading` answers names it.
- [x] 1.4 Vitest in `stored-reading.test.ts` (or `summary.test.ts`) under `A housing company paper's summary`: `A notice's summary is stored`, `The dates are stored with their times`, `A point too long is left out`, `A ninth point is left out`, `A date that isn't a day is left out`, `A page beyond the pages read is no page`, `A summary of the wrong shape spoils nothing else`; `orderDates` (the same day with and without a time); in `instructions.test.ts` the two fields as strict and required, and the prompt's new lines.

## 2. The timeout and the server

- [x] 2.1 `server/ai/ai.ts`: `timeoutMs?` on `ReadRequest`; `platform/ai.server.ts` uses `request.timeoutMs ?? AI_TIMEOUT_MS`. `pages.ts`: `PAPER_TIMEOUT_MS = 45_000`, sent by every reading of a paper in `reading.server.ts` (on the form, from the card, again); receipts unchanged (decision 4).
- [x] 2.2 `reading.server.ts` passes the pages counted to `toStoredReading`. The card reads `summary` and `dates` from the `reading` the view already gives it (`orderDates` in the card), `null` as none, so `view.server.ts` needs no change.
- [x] 2.3 Workers tests in `ai.server.test.ts` under `When the AI provider fails`: `A slow provider times out` with a receipt, `A housing company paper waits longer`, `A housing company paper times out after 45 seconds` (fake fetch and a short `timeoutMs` where the test can't wait, asserting the 45 000 the feature sends). In `charge-invoice.server.test.ts`: a paper's reading stores its summary from the form, from the card and through the seal; `A reading from before the summary has none`; reading again replaces the summary; a saved correction and *Hyväksy muutokset* keep it (decision 2).

## 3. The card

- [x] 3.1 Messages in fi, then sv and en with the `translate` skill (decision 7): *Tiivistelmä*, *Päivämäärät*, *Päätetty*, *Ehdotettu*, *Tiedoksi*, `s. {page}`, `klo {time}`, the AI line; `charge_invoice_plus` and `receipt_reading_info_charges` say that the paper is summarised.
- [x] 3.2 `ChargeInvoiceCard.tsx`: `SummaryPart` above the charges (decision 5), as lists, plain text only.
- [x] 3.3 Component tests in `ChargeInvoiceCard.test.tsx`: both parts and the line, a part left out when empty, the page left out without one, the time left out without one, `A point is shown as plain text`.
- [x] 3.4 Playwright in `e2e/charge-invoice-reading.spec.ts`, each `describe` and `test` named exactly after its requirement and scenario: all scenarios of `The summary on the card` (with `charge_notice`, `notice_dates` and the existing `coOwned` and member helpers), and the changed `A free user sees the Plus line` and `The dialog names charge invoices`. Helpers in `e2e/support/charge-invoices.ts` (`summaryPart`, `datesPart`), listed in its README. The card with a summary in the axe scan, both colour schemes.

## 4. Correcting the summary

- [x] 4.1 `summaryCorrected` in `storedReadingSchema` and in `isAsRead`; `readings.saveSummary`, which leaves `reviewed_at` alone; the input schema with the limits shared with `toSummary`; `saveSummaryCorrections` and its server function (design.md, decision 10); the log line `charge_invoice.summary_corrected`; the reason `paper_changed` in `reasons.ts`. `NOT_RECORDED` of `recorded.test.ts` if the test asks for it.
- [x] 4.2 Workers tests under `Correcting a paper's summary`: `A co-owner's correction is not overwritten`, `A point can't be added` (also a repeated index), `Correcting the summary doesn't check the charges`, `A member without recording rights can't correct a summary`, a document of another kind, the charges and treatment unchanged, the log line without text; under `Reading a housing company paper again`: `A paper with a corrected summary is not read again`. Vitest for the schema's limits.
- [x] 4.3 Messages in fi, then sv and en with the `translate` skill: *Korjaa tiivistelmä*, *Tallenna tiivistelmä*, the fields, *Poista* with an accessible name that tells which row, the corrected line, `paper_changed` and the field reasons.
- [x] 4.4 `SummaryCorrections.tsx`, the route `documents/$documentId/summary` and the link on the card; component tests of the removal, the focus after it and the field reasons.
- [x] 4.5 Playwright under `Correcting a paper's summary`: `Correcting a wrong year`, `Changing a point's status`, `Removing a point`, `Correcting a date`, `Removing everything`, `An empty point is not saved`. The capture's `minutes` answer has the wrong year. The page in the axe scan, both colour schemes.

## 5. Privacy, the user guide and the docs

- [ ] 5.1 `privacy.{fi,sv,en}.ts`: the stored reading includes the summary and the dates with the user's corrections, which may name people, kept as long as the document and seen by those who may record on the flat; `PRIVACY_DATE`. `docs/privacy/record-of-processing.md` §1.12 the same. `TERMS_VERSION` stays. The scenario `The privacy notice names the charge invoice reading` covers the sentence.
- [ ] 5.2 With the `generate-user-guides` skill: `dokumentit.mdx` in fi, sv and en (what the summary and the dates show, that they are AI-made and checked from the paper, how a wrong point is corrected or removed, and that papers read before have none), citing the new requirements and the new hashes of the changed ones; its capture script with a notice read as `charge_notice`, a shot of the card. `pnpm guide:check`, and capture the changed page with a fresh `GUIDE_DEMO_TAG`.
- [ ] 5.3 `docs/agents/current-state.md` (charge invoice reading: the summary, `toSummary`, the per-request timeout), CLAUDE.md (the AI provider's 20 s and 45 s, the new capture answer) and README "Receipt reading" if it names the timeout.

## 6. Review and archive

- [ ] 6.1 Run `pnpm check:traceability` before the archive and fix what it reports as pending for this change. After the last push, read CI (`gh pr checks`), fix every failure in one go, and push once.
- [ ] 6.2 Run the `pr-review` skill; spec questions go to the user.
- [ ] 6.3 Before marking the PR ready: on staging, the user adds real papers and reads their cards: a meeting invitation with attachments, a notice with dates, minutes if one is at hand, a correction of one point, a charge invoice (no summary expected) and a paper in Swedish if one is found; the PR says which were not tried (design.md, Risks).
- [ ] 6.4 `openspec archive add-paper-summary` as the PR's last commit.
