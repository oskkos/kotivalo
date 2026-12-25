## Context

`add-charge-invoice-reading` and `add-treatment-reading` (#133 part 1, PRs #310 and #311) read a document of the kind `charge_notice` with Mistral OCR 4.1, once, from its first four pages (`MAX_PDF_PAGES` in `server/ai/ai.ts`). The checked reading is JSON with `version: 1` in `charge_invoice_readings.reading`. The card on the document's details page is computed from it on every view (`view.server.ts`). It suggests charge changes (`suggest.ts`) and the financing charge treatment (`treatment.ts`). Five places gate on `document.kind === 'charge_notice'`: `reading.server.ts`, `view.server.ts`, `accept.server.ts`, `corrections.server.ts` and `reading.repository.server.ts`. The add form and the details route check the same kind (`DocumentForm.tsx`, `documents/$documentId/index.tsx`), and the receipt card's link to the documents opens the form with that kind (`ReceiptCard.tsx`).

The document kinds are `DOCUMENT_KINDS` in `server/db/schema.ts` (`lease`, `financial_statement`, `charge_notice`, `minutes`, `other`), a text column with a TypeScript enum. The words for each kind are in `features/documents/kinds.ts`, looked up as `kindLabel[kind]()`, so a kind the code doesn't know throws while rendering.

The allowance (`server/ai/allowance.ts`) counts one page before the call (`countFirstPage`) and the pages beyond it after (`countOtherPages`), so a user's last PDF of the day may go over the 20 pages by up to three.

Decisions taken with the user on 2026-12-25, recorded on #133 and #309: three kinds, a category from a fixed list that the AI fills in and the user can correct, the treatment read from every housing company paper, up to 12 pages or what the allowance leaves, no slider, *Lue uudelleen* when the allowance cut a reading, the income statement's figures left out. The tests behind them are in the proposal. Their scripts are `~/kuittitesti/kategoria.ts`, `irrota.ts` and `poytakirjat.mjs`, with results in `tulokset/kategoria.json` and `tulokset/sivut.json`. These hold personal data and are never in the repository.

## Goals / Non-Goals

**Goals:**
- One reading of a housing company paper gives its category, its charges and its financing charge treatment.
- Nothing a user has stored is lost or changes meaning, and the database holds only the new kinds after the deploy.
- A long paper is read further than four pages, and no reading goes over the allowance.
- A treatment read from a sentence about the loan share payments is never suggested.

**Non-Goals:**
- Inferring the treatment from the income statement's figures (#133, until a capitalising company's statement is tested).
- Summaries (#309), reminders from dates in the papers.
- Reading documents of the kind *Muu*, or moving them to *Taloyhtiön paperi* automatically.
- Renaming the capability `charge-invoice-reading`, its folder or its tables: the code and the spec keep their names, and only the words the user sees change.
- Keeping the previous version fully working between the migration and the deploy (decision 1).

## Decisions

### 1. Three kinds, rewritten in the same migration

`DOCUMENT_KINDS` becomes `lease`, `housing_company` and `other`, in the column's enum, the forms and the code alike. The old values are gone after the migration, which:
1. adds `property_documents.category` (nullable text)
2. fills it: `charges` where the kind is `charge_notice`, `financial_statement` and `minutes` where the kind has that name
3. sets `kind` to `housing_company` on the same rows

No code maps the old values. The add page ignores one in the address, as any kind it doesn't offer. A browser tab left open over the deploy that posts an old kind is refused by the input schema and works after a reload.

This departs from CLAUDE.md's rule that a migration keeps the previous version working ("Git and CI"), by the user's decision on 2026-12-25. Migrations run before the new code is live. Until it is, and after a rollback, the previous version meets `housing_company`, which it doesn't know:
- a document's details page, and the flat's details page when such a document is among the latest ones it lists, fail to render (`kindLabel[kind]` is undefined)
- the documents page leaves these documents out (`groupByKind`)
- they aren't offered for reading

Nothing is lost: the rows and the files are intact, and the new version shows them. A document the previous version saves with an old kind after the migration has run would be unknown to the new code, so the same `UPDATE` statements are run once more after the deploy (Migration Plan, step 3).

*Alternative:* keep the old values in the column, map them in the repository, and rewrite them in a later migration. That has no such window, but it leaves a mapping in the code and a second migration to remember. The user chose to do it at once.

### 2. The category is a column of the document, filled in once by the reading

```
property_documents.category: 'charges' | 'notice' | 'meeting_invitation' | 'minutes' | 'financial_statement' | null
```

`DOCUMENT_CATEGORIES` sits next to the kinds in `schema.ts`, and their words in `kinds.ts`. The repository writes `null` for a kind other than `housing_company`, as it clears `tenancyId` for a kind other than `lease`.

The reading's own category is stored in its JSON (`category`, default `null`, `version` staying `1`, as with the treatment in `add-treatment-reading`). When a new reading is stored, the same `atomically` batch runs `UPDATE property_documents SET category = ? WHERE id = ? AND category IS NULL`, when the reading has one. The guard in SQL keeps a category that the user set after the reading started.

Whether the user or the AI set a category is not stored. The AI writes only into an empty column, a document is read once (decision 5 replaces the reading but keeps the category), and the user can always change it on the edit form. A source column would only matter if the AI could overwrite its own earlier guess, and it can't.

Filling in the category is not `recordChange`d, because storing the reading isn't either. `charge_invoice.read` gets a field `category` with the code, for example `notice`. That is a fixed word, not a value read from the file in the sense of "What AI calls log": no amount, date, name or text.

*Alternative:* show the reading's category only on the card, and keep the document's category as the user's alone. Rejected: the documents page then groups a read paper under *Taloyhtiön paperit*, and the user's question "where is my last statement" isn't answered unless they choose the category by hand.

### 3. The prompt and the schema, as tested

`instructions.ts` gets `category` in `chargeInvoiceAnswer`, with the values above and `null`. The prompt gets the six lines of `~/kuittitesti/kategoria.ts`, which define each value by what the document as a whole is. A file with attachments is what its first document is. The rest of the prompt is unchanged: the test ran the production prompt with only these lines added. The income statement figures in that test script are not taken.

`toStoredReading` keeps a category the enum knows and stores `null` otherwise, like `basis`. `catch(null)` in the answer schema keeps an unknown category from failing the whole answer.

### 4. The treatment's sentence must name the financing charge

`toStoredReading` stores no treatment when the trimmed sentence doesn't match

```
/(rahoitusvastik|pääomavastik|finansieringsvederlag|kapitalvederlag)/iu
```

The stems cover every Finnish inflection (*rahoitusvastikkeet*, *pääomavastikkeiden*) and the Swedish definite forms. The test's wrong "capitalised" came twice from a statement whose quoted sentences name only the loan share payments ("päätetty osakkaiden lainaosuuksien rahastoinnista") or a maintenance charge ("…periä tai jättää perimättä tarvittaessa 1-2 hoitovastiketta"). Plain *vastike* is therefore not enough. Checked against every sentence quoted in the tests: the seven different sentences behind a right treatment (58 readings) pass the pattern, and the two behind the wrong one fail it.

*Alternative:* ask the model in the prompt to quote only sentences that name the financing charges. Rejected as the only guard: the prompt already says so, and the miss happened anyway. A check in code can be tested and doesn't drift with the model.

### 5. Pages: a limit per feature, capped by what the allowance has left

`ReadRequest` gets `maxPages`. Mistral's adapter sends `pages: [0 … maxPages - 1]` for a PDF, and nothing for an image. `MAX_PDF_PAGES` gives way to the features' limits: `RECEIPT_PAGES = 4` in `receipt-reading`, and `HOUSING_COMPANY_PAGES = 12` in `charge-invoice-reading`.

`countFirstPage` already returns the counter after counting the first page. It now also returns `left = AI_PAGES_PER_DAY - count + 1`: the pages the user may still read, the counted one included. Both features ask for `Math.min(limit, left)`. A reading then never goes over the user's allowance, and the "may go over by at most three pages" rule is gone, for receipts too. A receipt read with one page left reads only its first page. That page usually holds the total, and the alternative is two counting rules for one allowance. The shared cap still refuses, and doesn't cap pages: it is a safety limit, not a user's budget.

`charge_invoice_readings` gets `pages_asked` (nullable integer). It is `null` for a reading stored before, whose pages were asked for as four. The card's page note is a pure function of `pages`, `pagesAsked` and the limit:

| `pagesAsked` | `pages` | Note |
|---|---|---|
| 12 | 12 | the first 12 pages were read; check later ones by hand |
| < 12 | = `pagesAsked` | the first `pages` were read because the day's readings ran low; *Lue tekoälyllä uudelleen* |
| any | < `pagesAsked` | none: the file was shorter |
| `null` | 4 | the first four pages were read (today's wording, without "vain") |

The second row can show for a file that had exactly that many pages. Mistral reports only the pages it processed, not the file's length, and counting a PDF's pages in the Worker would mean parsing it. The note therefore says "if the file has more pages".

*Alternative:* read the whole file and count all of it. Rejected by the test: 17 pages lost a decided treatment that 12 found, and one paper could take a whole day's allowance.

### 6. Reading again

`rereadChargeInvoice` (a server function next to `readChargeInvoice`) runs the same checks, then requires both of these:
- the stored reading's `pagesAsked < 12` and `pages === pagesAsked`
- the reading is as read: `reviewedAt` is `null`, and no line points at a charge created from it

Without the first, it returns the stored reading. Without the second, it refuses with `charge_invoice_changed`. It then reads and replaces the row with `UPDATE … WHERE document_id = ? AND updated_at = ?`, the `updatedAt` it checked. That guard keeps a correction or an accept that lands meanwhile, and the re-read then answers `charge_invoice_changed`. The pages are counted as for a first reading, and the call is logged as `charge_invoice.read` with `again: true`.

Whether a line points at a created charge is already in the reading's corrections: the accept writes the new charge's id into the line's `target` in the same batch (`accept.server.ts`). Any target that isn't `null` therefore means the reading has been changed.

*Alternative:* let *Lue uudelleen* drop corrections and keep accepted charges. Rejected: an accepted new charge stays matched to its line only through the stored reading, so replacing it would suggest the same charge again.

### 7. The card

The title becomes *Luettu tekoälyllä*, the read button *Lue tekoälyllä*, and the progress and failure lines speak of the document. `chargesPart(reading, category)` decides the charges part: as now for an invoice or a notice; for a proposal, something else or an invoice without charges, the line "doesn't give the flat's charges" only when the document's category is `charges`. When neither that part nor the treatment part shows, one line says that nothing was found on the pages read. The page note follows decision 5.

The view gets the document's category from the documents repository, which the view already reads for the kind.

### 8. The capture

The capture's answers get `category`. The current charge answers get `charges`, and `charge_notice` gets `notice`. New answers:
- `financial_statement`: something else, `financial_statement`, a decided income treatment with a sentence that names the financing charges
- `loan_shares_only`: a decided `fund` with a sentence about the loan share payments only (decision 4)
- `long_paper`: a meeting invitation with no charges, 36 pages

The capture now reports `pages` as `min(maxPages, the answer's pages)`, one by default, and keeps `maxPages` in `capturedReadings`. The Playwright test of the allowance cut reads two `long_paper` documents: 12 pages, then the 8 that are left.

## Risks / Trade-offs

- [Real minutes and a real capitalising company's paper are untested; the minutes in the test were invented] → The user checks on staging with real papers before the PR is marked ready (tasks, group 8). A capitalised treatment still opens only the treatment form, which the user saves.
- [The AI picks a wrong category] → It was right 126 of 126 times. A wrong category only files the paper under another heading: the user changes it on the edit form, and the AI never overwrites it.
- [One long paper uses 12 of the day's 20 pages] → Agreed with the user: such papers come a few times a year. The add form says the limit, and *Lue uudelleen* covers a cut reading.
- [More kinds of papers, some with names of board members or attendees, go to Mistral] → Under the same zero data retention. The reading stores no names ("What a charge invoice reading holds"), and the privacy notice names the papers. A lease and *Muu* are still never sent.
- [Pages with a rewritten document fail in the previous version between the migration and the deploy] → The window is the deploy step's length (23 s in the last deploy, PR #311). After a rollback it lasts until the rows are put back with the statement in the Migration Plan.
- [A receipt read near the end of the allowance reads fewer pages] → Rare, and the total is usually on the first page. It replaces a rule that let the allowance be exceeded.
- [The cut note can show for a file that is exactly as long as the pages read] → The note says "if the file has more pages", and reading again costs only pages that exist.

## Migration Plan

1. The migration adds `property_documents.category` and `charge_invoice_readings.pages_asked`, fills `category` from the three old kinds, and rewrites those kinds to `housing_company`. It has no `DROP`, `RENAME` or table rebuild, so `breaking.test.ts` doesn't notice the break; a comment above the `UPDATE` names this decision.
2. The deploy follows at once in the same job.
3. After the deploy, count the rows with an old kind, and run the `UPDATE` statements again if there are any.
4. Rollback: the smoke test may roll the code back by itself, but not the database. The old kinds are then put back by hand, which `category` makes possible. A paper of a category or without one that the old version doesn't have becomes *Muu*:

   ```sql
   UPDATE property_documents SET kind = CASE category
     WHEN 'charges' THEN 'charge_notice'
     WHEN 'financial_statement' THEN 'financial_statement'
     WHEN 'minutes' THEN 'minutes'
     ELSE 'other' END
   WHERE kind = 'housing_company';
   ```

   Before the next deploy the first `UPDATE` statements are run by hand, because the migration is already marked as applied.

## Open Questions

- The Finnish wording of the new texts (*Taloyhtiön paperi*, *Luettu tekoälyllä*, *Lue tekoälyllä uudelleen*, the field *Tyyppi* and *Ei valittu*, the page notes). They are written at implementation and reviewed with the user on staging, and the Swedish and English with the `translate` skill.
