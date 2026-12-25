## 1. The readings and remembered names: schema, migration and repository

- [x] 1.1 `src/server/db/schema.ts`: `charge_invoice_readings` and `charge_invoice_names` per design.md, decision 2 (`id()`, `instant()`, the cascades, the unique index and the check that exactly one charge id is set). `pnpm db:generate`, commit the migration.
- [x] 1.2 `features/charge-invoice-reading/reading.repository.server.ts`: `find(documentId)`, `store(documentId, propertyId, reading, pages, model, now)` (insert guarded by the document being the flat's and of the kind `charge_notice`, `ON CONFLICT DO NOTHING`, returning whether it stored), `saveCorrections(actorId, documentId, reading, now)` (guarded by `mayRecord`, sets `reviewed_at`), and `names.forProperty(propertyId)` and the upsert statement builder for accept. The JSON is parsed with the Zod schema of `stored-reading.ts` (stub of the type here, filled in group 2).
- [x] 1.3 The flat deletion cascade test (`property.repository.server.test.ts`, `CHILD_TABLES` and `fill`): both tables. Workers tests of the repository: first write wins, a document of another kind or another flat stores nothing, deleting the document or the charge deletes the rows, the check refuses both or neither id.

## 2. Shared AI parts, the prompt and the stored reading

- [x] 2.1 Move `userAllowance`, `sharedAllowance`, `countFirstPage` and `countOtherPages` from `receipt-reading/reading.server.ts` to `server/ai/allowance.ts` unchanged (decision 6); the receipt reading's Workers tests stay green. `ReadRequest.feature` gets `charge_invoice`.
- [x] 2.2 `platform/ai.server.ts`: the capture's answers by feature, and the charge invoice scenarios of decision 14 with fictional companies and amounts.
- [x] 2.3 `features/charge-invoice-reading/instructions.ts`: the prompt and the Zod answer of `~/kuittitesti/sekalaiset.ts` (decision 3), converted with `z.toJSONSchema()`; a test that the schema is strict.
- [x] 2.4 `stored-reading.ts`: the stored shape with `version: 1` and `toStoredReading(answer)` per decision 4. Vitest: `An invoice's reading is stored in cents`, `An amount with fractions of a cent is unknown`, `A zero line is left out`, and the date and length checks.

## 3. Matching and the suggestion, as pure functions

- [x] 3.1 `match.ts`: name normalisation and `matchLines(period, flat)` per decision 7.
- [x] 3.2 `suggest.ts`: `suggestChanges(reading, flat)` per decision 8: the changes, mentions, blocking problems, warnings and the `key`; periods in order on a working copy; the ownership start; the one-off month.
- [x] 3.3 Vitest: every scenario of `Matching an invoice's lines to the flat's charges` and `What a charge invoice suggests`, plus a per-occupant water line whose amount isn't whole cents per occupant, a new water charge's basis, and an ended financing charge's name.

## 4. The charge repositories' changes as statements

- [x] 4.1 `recurring-amount.repository.server.ts`: statement builders for setting an amount, adding a financing charge with its first period and setting a one-off month, returning `{ statements, appliedBy }`; the existing methods run them (decision 10).
- [x] 4.2 `usage-charge.repository.server.ts`: the same for setting an amount, adding a usage charge with its first period and setting a one-off month.
- [x] 4.3 The existing Workers tests of both repositories pass unchanged; add one that runs two builders of different sequences in one `atomicBatch` and reads `applied()` of each.

## 5. Reading, correcting and accepting on the server

- [x] 5.1 `features/charge-invoice-reading/reading.server.ts`: `readChargeInvoice` per decision 5, with the refusals and the allowance, `charge_invoice.read` at `info` (ids and page count) and `charge_invoice.answer_invalid` at `warn`.
- [x] 5.2 `view.server.ts`: `getChargeInvoice(propertyId, documentId)`: whether the card is offered (recording, Plus, AI, the switch), the stored reading and its suggestion, loading the flat's charges, usage charges, exceptions, ownership start, occupants and names with a fixed number of queries.
- [x] 5.3 `corrections.server.ts` and `schemas.ts`: saving corrections (the start months, amounts with `parseDecimal`, the targets checked against the flat's charges), `charge_invoice.corrected` at `info`.
- [x] 5.4 `accept.server.ts`: `acceptChargeInvoice` per decision 10: the key, `charge_invoice_blocked`, one `atomicBatch` with the names, `amount_changed` when a guard missed, one `recordChange('charge_invoice.accepted', …)` with the document as subject and the count.
- [x] 5.5 `change-history/kinds.ts`: `charge_invoice.accepted` (subject `document`, page `document`) with its text in `texts.ts`; `NOT_RECORDED`: `charge_invoice.read` and `charge_invoice.corrected` with the reason. `src/lib/reasons.ts`: `charge_invoice_changed`, `charge_invoice_blocked`, with their messages.
- [x] 5.6 `functions.ts`: the four server functions (mocking the new `functions.ts` in `router.test` lands with the first route that imports it, 6.1).
- [x] 5.7 Workers tests: `A document is read once`, `A lease is never read`, `The server refuses a charge invoice on a flat no Plus covers`, `A member without recording rights is refused a reading`, `The server refuses a charge invoice reading that was turned off`, `An unreadable answer stores nothing found`, `The reading goes with its document`, the size refusal before the file is fetched, `Accepting a charge invoice is one change`, `A changed suggestion is refused`, `A blocked suggestion is refused by the server`, `A member without recording rights can't accept`, a guard that misses storing the rest, the names remembered on accept (`A remembered name matches the next invoice`), one change notification captured for one accept, and the log lines carrying no amounts or names.

## 6. The card, the switch on the add form and the kind's name

- [x] 6.1 `ChargeInvoiceCard.tsx` on the details page per "The charge invoice card": the states of reading, the failures with when readings come back (`return-time.ts`), the changes, mentions and warnings, *Hyväksy muutokset* and *Korjaa*, the Plus line with `PlusMark`, the switch when it is off. Mock `functions.ts` in `router.test`. `useChargeInvoiceReading()` starts a reading from the router state `readCharges` (decision 5) or the button, and logs a lost connection as `network`.
- [x] 6.2 `DocumentForm.tsx`: the switch *Lue vastikkeet tekoälyllä* under the file for `charge_notice` (decision 12), and the router state after saving. The receipt card's information dialog becomes a shared component with the line on charge invoices.
- [x] 6.3 The kind's name and heading in `messages/*.json` (*Vastikeilmoitus tai -lasku*, *Vastikeilmoitukset ja -laskut*); the card's and the dialog's messages. Finnish first, then Swedish and English with the `translate` skill; if a term bank entry is added (*vastikelasku*), the `term-critic` agent reviews the diff.
- [x] 6.4 Component tests of the card's states and of the form's switch shown only for `charge_notice`.
- [x] 6.5 `e2e/support/documents.ts`: adding a document with an `x-test-reading` answer and a flat with the charges of "A new year's charges"; listed in the helpers' README. Test files hold no personal data.
- [x] 6.6 Playwright, `e2e/charge-invoice-reading.spec.ts`: `Adding a charge invoice reads it`, `Reading a document added earlier`, `A minutes document has no card`, `A free user sees the Plus line`, `A member with recording rights reads a charge invoice`, `A member without recording rights sees no card`, `The switch is on the add form for a charge invoice`, `Turning reading off on the add form`, `The dialog names charge invoices`, `The provider fails on a charge invoice`, `The day's readings are used up on a charge invoice`, `A charge invoice too large to read`, `The card lists the changes`, `The card says the charges are up to date`, `A notice points to the invoice`, `A document without charges`, `Accepting a new year's charges`, an axe scan of the card in both colour schemes. `No card when AI is off` as a Workers test, and `Only four pages were read` and `Charge invoices under their heading` as component tests (the capture always answers one page). Update the documents specs that name the old kind.

## 7. The correction page

- [x] 7.1 Route `src/routes/_authed/properties/$propertyId/documents/$documentId/charges.tsx` and `ChargeInvoiceCorrections.tsx` per "Correcting a charge invoice's reading": a period's start month, each line's amount and its choice, the sum against the total; *Peru* and *Tallenna korjaukset*. Messages in three languages.
- [x] 7.2 Component tests of the choices offered by line type and of the required start month.
- [x] 7.3 Playwright: `Choosing the charge of a line`, `Setting a missing start`, `A checked sum allows accepting`, `Leaving a line out`, `A correction changes no charge`, with an axe scan.

## 8. Bringing the file from the entry form

- [x] 8.1 `features/documents/handoff.ts` (decision 13); `ReceiptCard`'s link puts the file in it; `DocumentForm` takes it once on mount. The card's line on adding the invoice to the documents, in three languages.
- [x] 8.2 Component test that a reload's empty handoff opens the form without a file. Playwright in `e2e/receipt-reading.spec.ts`: `The link brings the file along`, and the existing `A housing charge invoice is pointed to the documents` and `The link opens a new document of the right kind` updated to the new kind's name.

## 9. Plus texts, privacy and terms

- [x] 9.1 `plus_benefit_receipts_*`, `plus_card_plus_includes`, `plus_card_upgrade` and `front_page_plans_plus` name charge invoices, in three languages with the `translate` skill.
- [x] 9.2 `privacy.{fi,sv,en}.ts` per the privacy delta, `PRIVACY_DATE`; `terms.{fi,sv,en}.ts` per decision 11, `TERMS_VERSION` 4 → 5. `docs/privacy/record-of-processing.md`: 1.12 widened to charge invoices, the stored reading and the remembered names.
- [x] 9.3 Tests: `content.test.ts`; Playwright of `The privacy notice names the charge invoice reading`, `The terms state that a receipt reading is a suggestion` with its new wording, `Receipt reading is a benefit, not coming` and the account card's scenarios; check that the e2e and guide helpers that accept the terms pass with version 5.

## 10. The user guide and the docs

- [x] 10.1 With the `generate-user-guides` skill: `dokumentit.mdx` (reading a charge invoice, the card, accepting, correcting) and `vastikkeet.mdx` / `kayttomaksut.mdx` where they say how charges are set, in fi, sv and en, with their capture scripts and the `x-test-reading` answer; `kotivalo-plus.mdx` and `tietosuoja.mdx` for the new texts. Requirements left out go in `docs/guide/not-in-guide.json` with a reason. `pnpm guide:check`; capture the pages whose scripts changed with a fresh `GUIDE_DEMO_TAG`.
- [x] 10.2 `docs/agents/current-state.md`: the charge invoice reading paragraph, and the allowance's new place in the AI services paragraph. CLAUDE.md: the AI paragraph names `server/ai/allowance.ts` and the charge invoice capture answers.

## 11. Review and archive

- [x] 11.1 After the last push, read CI (`gh pr checks`), fix every failure in one go, and push once.
- [x] 11.2 Before marking the PR ready: on staging, read one real charge invoice as a PDF and one as a phone photo, and read `cpuTimeMs` of the readings. (Tried on staging by the user on 2026-12-25 and found working; `cpuTimeMs` was not read, and is checked from the first readings in production, design.md, Risks.)
- [x] 11.3 Run the `pr-review` skill; spec questions go to the user.
- [x] 11.4 `openspec archive add-charge-invoice-reading` as the PR's last commit.
