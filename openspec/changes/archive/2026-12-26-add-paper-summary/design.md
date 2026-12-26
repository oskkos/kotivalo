## Context

A housing company paper (`housing_company`) is read once with Mistral OCR 4.1 in one request: `instructions.ts` holds the prompt and the strict schema, `reading.server.ts` sends it, `stored-reading.ts` checks every value into a `StoredReading` (`version: 1`), stored as JSON in `charge_invoice_readings.reading`, and `ChargeInvoiceCard.tsx` shows it. Since `read-paper-on-file-choice`, a paper read on the add form is held by the browser as a sealed `StoredReading` until the document is saved.

#309 asks for a summary of the paper. On 2026-12-26 the user chose to make it **automatically, in the same call**. Two test rounds were run that day in `~/kuittitesti` (personal papers, outside the repository):
- `yksikutsu.ts`: today's production prompt (bundled from `instructions.ts`) against the same with a summary added, 24 papers × 3 and two photos, 18 calls at a time. Existing fields 71/76 against 72/76 on the calls that were answered, the same 276 pages. Papers of 11–12 pages took a median of 21 s (today's prompt) and 23 s (with the summary); 8 and 10 of 14 went over 20 s.
- `yksikutsu2.ts`: the tightened prompt of decision 1 on the problem papers, 27 readings, 4 calls at a time. Existing fields 26/27 (the one miss also happens with today's prompt), the invitation's proposed treatment right 5/5 (3/7 wrong in the first round), no names or charge prices, the slowest 15.5 s. Left: one point gave the year 2025 for 2027, and a Christmas notice still listed its advice.

## Goals / Non-Goals

**Goals:**
- A summary and the paper's dates in the same request, at no extra pages, without making the charges, the treatment or the form's fields worse.
- A wrong point can be corrected or removed.
- Points that can't break the card or the reading: checked, bounded, shown as plain text.
- Long papers that finish more often than at 20 s.

**Non-Goals:**
- Reminders from the dates, a summary on request or for papers already read, a summary in the reader's language.
- Summaries of leases or of documents of the kind *Muu*.
- Telling a wrong point from a right one by itself: the user corrects it, and the card says that the summary is AI-made and gives the page.

## Decisions

### 1. The prompt: today's, with two fields added at the end

The prompt stays word for word as in `instructions.ts` today, with these two changes, as tested in `yksikutsu2.ts`:
- `"decided": … false if it is only proposed, as always in an invitation to a meeting ("hallitus esittää", "päätetään"), null only when "treatment" is "not_stated".` in place of `false if it is only proposed, null if not stated.` (the combined prompt lost the invitation's proposal without it)
- before `Never calculate or guess…`:

```
- "summary": what a landlord who owns a flat in the building and rents it out needs to know and doesn't see in the fields above, in the document's own language: at most 8 points, the most important first, each one short plain sentence. Fewer is better: leave out a point rather than fill the list.
  - Choose only: renovations and repairs that are planned, decided or done, and what they cost; permission to collect extra charges; what the landlord or the tenant must do, and by when; visits to the flats; changes to keys, access or the manager; a coming general meeting.
  - Always leave out: the monthly charges, their prices and that they change or stay the same; how the financing charges or loan share payments are booked; the result of the year, dividends, confirming the financial statements and discharge from liability; contact details and reference numbers; general advice and seasonal reminders (recycling, waste, Christmas trees, candles, fireworks, fire alarms). A notice with only such advice has an empty list.
  - Never write a person's name, also not as the one to contact: write "isännöitsijä" or "the property manager" in the document's language, or leave it out.
  - An empty list for a charge_invoice with no notice in it.
  - "text": the sentence. Say only what the document says, with its own verb: what was decided is not yet done ("päätettiin uusia", not "uusittiin"), and what is proposed or on a meeting's agenda is not decided ("ehdotetaan", not "päätetään"). Never conclude that a renovation is coming from the name of a charge or a loan.
  - "status": "decided" (the meeting or the board has decided it), "proposed" (only proposed, planned or on the agenda of a coming meeting) or "info"
  - "page": the page it is on, from 1
- "dates": the days still ahead when the document was written on which something happens or must be done, otherwise an empty list. Only days printed in the document, never worked out from a week number. Not the document's own date, a due date of the charges or the first day of a charge.
  - "date" as YYYY-MM-DD, "time" as HH:MM or null, "what" in the document's own language, "page" from 1
```

The schema gets `summary: [{ text, status: decided | proposed | info, page }]` and `dates: [{ date, time, what, page }]`, both required in the strict JSON Schema, as tested. `instructions.ts`'s header comment names the test.

*Alternatives:* a separate call (24 pages for a long paper against 20 a day) or a chat model over the OCR text (untested, and a second subprocessor path). Both rejected on #309.

### 2. Stored as two keys of the reading, `version` stays 1

`StoredReading` gets `summary: StoredPoint[] | null` and `dates: StoredDate[] | null`, both `.default(null)`, and `summaryCorrected: boolean`, `.default(false)` (decision 10). `null` is "read before the summary"; `[]` is "read, nothing to say". `version` stays 1 as when the treatment and the category were added: an older reading parses with nulls.

```ts
StoredPoint = { text: string (1–300), status: 'decided' | 'proposed' | 'info', page: number | null }
StoredDate  = { date: ISO date, time: 'HH:MM' | null, what: string (1–200), page: number | null }
```

The correction page and *Hyväksy muutokset* parse, change and write the whole reading through `storedReadingSchema`, so the keys survive them; a Workers test checks it. A rollback to the code before this change would drop the keys on the next correction (Zod strips unknown keys). That is acceptable: only the summary is lost, never charges.

### 3. The checks: a pure `toSummary(answer, pages)`

In `chargeInvoiceAnswer` both fields use `.nullable().catch(null)` on the whole list, as `name` and `date` do, so a summary of the wrong shape becomes none and spoils nothing else. Each item is checked separately in `toSummary` (in `stored-reading.ts` or its own `summary.ts`): trimmed text 1–300 (point) or 1–200 (date's `what`), status one of the three, `isoDate` for the day, `/^([01]\d|2[0-3]):[0-5]\d$/` for the time (else `null`), the page an integer `1..pages` (else `null`), the first 8 points and the first 10 dates kept in the answer's order. `toStoredReading(answer, pages)` takes the pages the provider counted.

The limits are generous against the test (the longest point was 262 characters) and keep the sealed text under `MAX_SEALED_READING_LENGTH` (100 000): 8 × 300 + 10 × 200 is under 5 000 characters.

### 4. The timeout is the request's: 45 s for a paper

`ReadRequest` gets `timeoutMs?: number`; `platform/ai.server.ts` uses `request.timeoutMs ?? AI_TIMEOUT_MS` (20 s). The feature sets `PAPER_TIMEOUT_MS = 45_000` beside `HOUSING_COMPANY_PAGES` in `pages.ts`, for every reading of a paper (on the form, from the card, again). Receipts keep 20 s.

Workers counts CPU time, not the time spent waiting on `fetch`, and a request may stay open while the client waits, so 45 s fits the Free plan. The browser shows the reading's progress as now; saving never waits for it.

*Alternative:* fewer pages. Rejected: an invitation's prices were on page 8, and today's prompt is already slow on 12 pages.

### 5. The card: two parts first, the charges after

`ChargeInvoiceCard.tsx` gets a `SummaryPart` above `chargesPart`, shown when the reading has a point or a date:
- *Tiivistelmä*: a list (`<ul>`), each point's text with its status as a small label (*Päätetty*, *Ehdotettu*, *Tiedoksi*) and *s. 4*.
- *Päivämäärät*: a list ordered by `orderDates` (pure: by day, then the ones without a time, then by time), each `formatDate(date)`, the time through a message (`klo 17.00`, `kl. 17.00`, `17:00`), the description and the page.
- one line: the summary is made by AI from the pages read, may be wrong, and is to be checked from the paper. The page's own file button stays where it is.

Text is rendered as React text, never as HTML. The reading view (`view.server.ts`) passes `summary` and `dates` through, ordered; the card decides nothing else. The two parts follow the card's existing visibility, so a member without recording rights or a flat no Plus covers shows none.

### 6. Language: as read

The points stay in the paper's language for everyone who sees them. A translation would need another call or another model, and co-owners should see the same words. Only the labels, the page mark and the times come from the reader's messages.

### 7. Messages and terms

New Finnish keys: the part titles *Tiivistelmä* and *Päivämäärät*, the three status labels, the page mark `s. {page}`, the time `klo {time}`, the AI line, and the changed dialog sentence and Plus line. Swedish and English through the `translate` skill; *päätetty / ehdotettu* are checked against the term bank's words for the treatment's decided and proposed, so both parts of the card use the same words.

### 8. The capture's answers

Every capture answer gets `summary: []` and `dates: []` (a charge invoice says nothing more). `charge_notice` gets the two points of the scenario "The card shows a notice's summary"; a new `notice_dates` answer (a notice with no charges) gets the two dates of "The dates are in order"; `minutes` gets a point. The Workers tests of the checks use the provider fake with raw answers, not the capture. CLAUDE.md's list names `notice_dates`.

### 9. Privacy

The summary is new stored text that may name a person despite the prompt. The privacy notice (fi, sv, en) and `docs/privacy/record-of-processing.md` §1.12 name the summary and the dates in the stored reading, kept as long as the document and seen by those who see the card; `PRIVACY_DATE` moves to the day of the change. The file, the subprocessor and the purpose (a Plus feature on the user's own papers) are the same, so `TERMS_VERSION` stays.

### 10. Correcting: a page of its own, a flag of its own

`documents/$documentId/summary.tsx` shows `SummaryCorrections.tsx`, built as *Korjaa vastikkeet* is: TanStack Form, one save. A removed row leaves the form at once and the stored summary only on saving. Focus moves to the next row's *Poista*, or to the save button when none is left.

`saveSummaryCorrections` (`summary-corrections.server.ts`) runs in `recordOnFlat` as `saveChargeInvoiceCorrections` does. The input is `{ propertyId, documentId, version, points: [{ index, text, status }], dates: [{ index, date, time, what }] }`. `index` is the item's place in the stored list: an index left out is a removal, and one that is unknown or repeated is refused as invalid, so nothing can be added. The page number comes from the stored item, never from the browser. The Zod schema shares its limits with `toSummary`.

**`reviewed_at` is not set.** It means that the user has checked the charges, and lets an invoice whose lines don't add up be accepted; correcting a sentence must not do that. The reading's JSON gets `summaryCorrected: true` instead. `isAsRead` (`pages.ts`) requires it to be false, so a corrected summary isn't replaced by reading again. `readings.saveSummary` is a guarded update like `saveCorrections` (the stored text unchanged, the actor may record) without `reviewedAt`.

`version` is the hash of the whole stored reading, as on *Korjaa vastikkeet*. A summary correction therefore also refuses a charge correction page opened before it, and the other way round. That is rare and loses only one form; the alternative, merging two edits of one JSON value, isn't worth it. The refusal has a new reason, `paper_changed`, because the text of `amount_changed` speaks of amounts.

*Alternative:* only removing a point. Rejected by the user on 2026-12-26: a removed point leaves the right fact unsaid, and the dates should be right if reminders are made from them later.

## Risks / Trade-offs

- **A point can be wrong** (the year 2025 for 2027 in one of 27 readings) → each point has its page, the card says the summary is AI-made and to be checked, a wrong point can be corrected or removed, and nothing of the flat changes from it.
- **Names can slip through** → asked against twice in the prompt, none in the second test round; the privacy notice says that a summary may name people.
- **Untested:** papers in Swedish, real minutes (only made-up ones), photographed multi-page notices. → Staging check with real papers before the PR is ready (task 6.3); Swedish is told in the PR as untested if no paper is found.
- **Waiting up to 45 s** on a long paper → the form saves without waiting, and the card's reading state is unchanged.
- **Papers already read get no summary** → the user's choice on #309; *Lue tekoälyllä uudelleen* only exists for a reading the allowance cut short.
- **A longer answer** costs nothing per page, but more output time; measured in the test as about 1–2 s more on the median.

## Migration Plan

No migration. Deploy as usual; older readings show no summary. A rollback keeps every reading readable.

## Open Questions

- The Plus page's list of benefits (`plus-subscription`) and the account's Plus card still say "reading receipts and charge invoices". Left as they are in this change; a later wording pass may name summaries.
