## 1. The AI interface, the Mistral provider and the capture

- [x] 1.1 `src/server/ai/ai.ts`: `ReadRequest`, `Reading`, `ReadDocument`, `AiFailure`, `AiError` and `MAX_PDF_PAGES` (design.md, decision 1). `scripts/docs/layers.ts`: `src/server/ai/` in the server core's files.
- [x] 1.2 `platform/ai.server.ts`:
  - `createMistralAi()` over an injected `fetch`, per decision 2: the fixed EU address, the request body for an image and for a PDF (`pages: [0, 1, 2, 3]`), the 20 s timeout, the status classes and the `ai.call_succeeded` / `ai.call_failed` lines
  - base64 with `toBase64()`
  - `createCaptureAi()` with `capturedReadings` and the `x-test-reading` answers of decision 4
- [x] 1.3 The context's `ai`, `undefined` when `AI_PROVIDER` is `off`; `x-test-reading` read only for the capture.
- [x] 1.4 `wrangler.jsonc`: `AI_PROVIDER` at the top level `capture`, staging `mistral`, production `off` until group 7. Add `MISTRAL_API_KEY` to staging's `secrets.required`, then run `pnpm cf-typegen`. `.dev.vars.example`: trying Mistral locally with a key of one's own.
- [x] 1.5 `consumeLimit(db, key, rule, now, amount = 1)` adds `amount` in the same single upsert. Add a Workers test of a weighted count crossing `max`.
- [x] 1.6 Workers tests:
  - with an injected `fetch`: `A reading goes to the EU endpoint`, `A PDF is read from its first four pages`, `Tests never call Mistral`
  - each failure scenario of `When the AI provider fails`, a body that doesn't parse, and `A reading logs no content` (the provider's lines)
  - `AI can be turned off` (the context side)
- [x] 1.7 CLAUDE.md: an "AI" paragraph among the platform constraints (the interface, `AI_PROVIDER`, the EU address, the capture, `x-test-reading`, the allowance's keys). Add the provider to `docs/agents/current-state.md`.

## 2. The receipt's instructions and the suggestion, as pure functions

- [x] 2.1 `features/receipt-reading/instructions.ts`: the prompt from `CATEGORIES` as tested on 2026-12-24 (the kinds, the paid date, the description in the request's language), `receiptAnswer` in Zod, and its JSON Schema with `z.toJSONSchema()`. A test checks that the schema is strict: every property required, no additional properties.
- [x] 2.2 `features/receipt-reading/suggestion.ts`: `toSuggestion(answer, { today, ownedFrom })` per decision 5, reusing the transaction schema's bounds (amount, date, note length), and euros to cents only when exact.
- [x] 2.3 `features/receipt-reading/prefill.ts`: `applySuggestion(values, changed, suggestion)` giving `{ values, filled }`; the note only when unchanged.
- [x] 2.4 Vitest:
  - the server-side scenarios of `What a receipt reading fills in`: `An invoice gives no date`, `A negative amount is left empty`, `A future date is left out`, `A date before the ownership is left out`, `A receipt without a category keeps the form's category`, `An offer fills in nothing`, `The description is in the user's language`, `A note without a description has the vendor`
  - a housing charge invoice filling in nothing, and the prefill's rules, including `A field the user typed in is kept` at the function level

## 3. Reading a receipt on the server

- [x] 3.1 `features/receipt-reading/reading.server.ts`: the steps of decision 6, with `ReadingRefusal`, the two allowance keys of decision 7 consumed in order (one page before the call, the rest of a PDF's pages after it), `availableAt` with `reading_limit_reached`, `AI_PAGES_PER_DAY` in `src/lib/`, and `ai.allowance_reached` (`warn`) and `ai.allowance_exhausted` (`error`).
- [x] 3.2 `features/receipt-reading/functions.ts`: `readReceipt` (POST, FormData, the session check, the size against `MAX_READING_BYTES` before the bytes are read).
- [x] 3.3 `getNewTransactionOptions` returns `readable` (the offered flats some Plus covers) and `aiOn`. Update its Workers tests, and the mock of the new `functions.ts` in `router.test`.
- [x] 3.4 Workers tests:
  - every scenario of `The daily AI allowance` with a fixed clock, and `Reaching the allowance is a warning`
  - the server's scenarios of `Receipt reading comes with Kotivalo Plus`: `The server refuses a flat no Plus covers`, `A member without recording rights is refused`, `A file of the wrong type is refused before reading`, `The server refuses a file too large to read`
  - `AI can be turned off` through `readReceipt`
  - a co-owner of a covered flat being read, and a flat's ownership start reaching `toSuggestion`

## 4. The receipt card and the form

- [x] 4.1 `features/receipt-reading/ReceiptCard.tsx` per decision 8: the shared `FileField`, the line on what reading does with the link to `/privacy`, the Plus line with `PlusMark`, and the status line for each state, including when readings come back (a pure function for today or tomorrow in Finland, with Vitest of `The time readings come back is told as today or tomorrow`) and the housing charge invoice's link to `/properties/$propertyId/documents/new?kind=charge_notice`.
- [x] 4.2 `useReceiptReading()`: reads the prepared file once it is chosen, keeps a sequence number, drops a stale or post-save answer, and logs a lost connection through `clientLog` as `network`.
- [x] 4.3 `TransactionForm.tsx`:
  - the receipt card after the income-or-expense choice, on new and edited entries
  - the `changed` set and the prefill flag
  - the *Kuitista* marks in the fields' descriptions, the date's invoice line, and the category's "couldn't be told" line
  - `receipt_reading.reviewed` on save
  - no reading for an income or an edited entry
- [x] 4.4 Messages in Finnish, then Swedish and English with the `translate` skill: the card's lines, each status, the mark, the invoice and category lines, the link, and the refusal codes. If a term bank entry is added, the `term-critic` agent reviews the diff.
- [x] 4.5 Component tests:
  - that a prefill doesn't count as the user's change
  - `Changing a filled field removes its mark`, `A replaced photo's reading is dropped` and `Saving while the receipt is read` with a mocked `readReceipt`
  - each card state, `Reading turned off says nothing` and `A lost connection is not an error`
- [x] 4.6 `e2e/support/receipts.ts`: choosing a receipt file with an `x-test-reading` answer, listed in the helpers' README. Test images that hold no personal data (generated, as `keksitty.jpg` was).
- [x] 4.7 Playwright, `e2e/receipt-reading.spec.ts`:
  - `A photo fills in the entry`, `The card tells what reading does`, `A field the user typed in is kept` (with `slow`)
  - `A co-owner's flat covered by another's Plus is read`, `An income is not read`, `Editing an entry doesn't read its new receipt`
  - `A housing charge invoice is pointed to the documents`, `The link opens a new document of the right kind`
  - `The provider fails`, `Today's readings are used up` (21 replaced photos), `A large PDF is attached without reading`, `Nothing was found`, `A free user sees the Plus line`
  - an axe scan of the card's states in both colour schemes
  - `The receipt card comes before the amount`, and the existing transaction specs adjusted to the new order

## 5. What Plus includes

- [x] 5.1 The purchase page: a sixth benefit, receipt reading with its limit from `AI_PAGES_PER_DAY`, and `plus_coming_receipts` removed from *Tulossa Plussaan*.
- [x] 5.2 The account page's Plus card: `plus_card_plus_includes` and `plus_card_upgrade` list receipt reading. `front_page_plans_plus` lists it too, keeping the front page in step, though its spec names no list. All three languages, with the `translate` skill.
- [x] 5.3 Playwright:
  - `Receipt reading is a benefit, not coming`
  - the changed scenarios of `The Kotivalo Plus card on the account page`
  - `The receipt card's Plus line is marked`
  - their component tests updated

## 6. Privacy notice and terms

- [x] 6.1 `privacy.{fi,sv,en}.ts`: Mistral AI as a recipient per the spec, and `PRIVACY_DATE`. `terms.{fi,sv,en}.ts`: the line that a reading is a suggestion. `TERMS_VERSION` 3 → 4.
- [x] 6.2 `docs/privacy/record-of-processing.md`: Mistral as a subprocessor, per decision 9, with the date the organization's settings were last checked.
- [x] 6.3 Tests: `content.test.ts`, and Playwright of `The privacy notice names the receipt reading` and `The terms state that a receipt reading is a suggestion`. Check the e2e and guide helpers that accept the terms still pass with version 4.

## 7. Turning reading on

- [x] 7.1 `wrangler.jsonc`: production `AI_PROVIDER` `mistral`, `MISTRAL_API_KEY` in its `secrets.required`, then `pnpm cf-typegen`.
- [x] 7.2 `src/wrangler-config.test.ts`: `Production reads with Mistral`, and production never `capture`.
- [x] 7.3 README, "Receipt reading":
  - the settings
  - setting the key on production and staging
  - the spending limit in Mistral's console
  - checking zero data retention and the training switch before each launch and after a plan change
  - turning AI off with `AI_PROVIDER` `off`

  **By hand (the user), before marking the PR ready:** set `MISTRAL_API_KEY` on staging and production, set the spending limit, and check both organization settings.

## 8. The user guide

- [x] 8.1 With the `generate-user-guides` skill, in fi, sv and en:
  - `tulot-ja-menot.mdx` gets the receipt card, the reading, the marks, the invoice date, the housing charge invoice and the daily limit (20 pages, an image being one page, back 24 hours after the first reading), and that only the first four pages of a PDF are read, so the total of a longer one is to be checked, with a capture script using the capture's default answer and `housing_charge`
  - `kotivalo-plus.mdx` gets receipt reading among the benefits
  - `tietosuoja.mdx` gets Mistral

  Cite the new and changed requirements with `pnpm guide:hash`. Put the `ai-services` requirements in `docs/guide/not-in-guide.json` with the reason that they describe the server.
- [x] 8.2 `pnpm guide:check`, and `pnpm guide:capture docs/guide/capture/tulot-ja-menot.capture.ts` with a fresh `GUIDE_DEMO_TAG`; `TERMS_VERSION` 4 needs new demo accounts.

## 9. Measuring on staging and the remaining docs

- [ ] 9.1 Once the PR is ready and deployed to staging, read on a phone a photo of about 1 MB and a PDF of just under 2 MB. Read `readReceipt`'s CPU time from Workers Logs. If it goes past the Free plan's limit, or leaves plenty of room, change `MAX_READING_BYTES` and the spec in this group (design.md, Risks).
- [x] 9.2 `CONCEPT.md` (the entry form, the AI features' provider and allowance), and `docs/agents/current-state.md` for the feature.
- [x] 9.3 On GitHub: correct #131's description to Mistral and one provider, and on #132 note the photo-first flow left to its own change. The PR closes #131 and #132.

## 10. The switch, the information and the look of a reading

- [x] 10.1 `user.receipt_reading` with its migration, its repository and the server function, the refusal in `readReceipt`, and `readingOn` in the new entry's options, with Workers tests.
- [ ] 10.2 The receipt card: the switch, the information dialog, the light over the file and the glow of the fields, in fi, sv and en, with component and Playwright tests.
- [ ] 10.3 The privacy notice, the record of processing, the guide in fi, sv and en, and `docs/agents/current-state.md`.

## 11. Review and archive

- [ ] 11.1 After the last implementation push and green CI, run the `pr-review` skill; take questions and spec decisions to the user.
- [ ] 11.2 `openspec archive add-receipt-reading` as the PR's last commit.
