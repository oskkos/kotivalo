## Context

`add-charge-invoice-reading` (change 1 of #133 part 1, PR #310) reads a document of the kind `charge_notice` with Mistral OCR 4.1. It stores the checked reading as JSON with `version: 1` in `charge_invoice_readings.reading` (`stored-reading.ts`). The card on the document's details page is computed from that reading and the flat's charges on every view (`view.server.ts`, `suggest.ts`). For a notice the card says only that charges come from the invoice.

The flat's financing charge treatment is a validity sequence in `financing_treatments` (`income_recognised` | `capitalised`), set on the form `/properties/$propertyId/amounts/treatment` (`TreatmentForm.tsx`) through `setFinancingTreatment` (`recurring-amounts.server.ts`). The form checks the date: the first of a month, not before the flat's first ownership month, not before the latest period's start (a date on the latest start corrects it). It records `financing_treatment.set` in the change history, which notifies the others.

The design comment on #133 ("Design decisions for part 1", 2026-12-25) fixed the outline of this change: suggest the treatment only when the document says it is decided and it differs from the stored one; always show the sentence; fill in the start date only when the document gives it; never accept it together with the charges. The user chose on 2026-12-25 that the suggestion opens the existing form filled in, instead of an accept on the card. The test of the combined schema is reported in the proposal; its script is `~/kuittitesti/yhdistetty.ts` (results in `tulokset/yhdistetty.json`, personal data, never in the repository).

## Goals / Non-Goals

**Goals:**
- Read the treatment in the request that already reads the charges, with no extra pages or calls.
- Show the sentence and both treatments on the card, so the user can judge the suggestion.
- Set the treatment only through the existing form, so its rules, history and notifications stay in one place.

**Non-Goals:**
- Financial statements and minutes (#133 part 2), a higher page limit, summaries (#309).
- Reading again a document read before this change.
- A one-step accept of the treatment, or a change kind of its own.
- Inferring the start month from a year ("vuonna 2026") or from the charges' periods.

## Decisions

### 1. One request, one schema

The answer's schema (`instructions.ts`) gets one more field, `financing_treatment`, as tested:

```
financing_treatment: {
  treatment: 'income' | 'fund' | 'not_stated'
  decided:   boolean | null
  from:      string | null   // first day of the financial year, only when printed
  quote:     string | null   // the sentence, word for word
}
```

The prompt gets the four lines of the tested prompt, including the warning not to confuse the financing charges with the one-off loan share payments, which the same sentence often treats the other way ("lainaosuussuoritukset rahastoidaan ja rahoitusvastikkeet tuloutetaan").

*Alternative:* a second request only for documents whose first reading is a notice or an invoice. Rejected: it costs those pages twice from the allowance and adds a step that can fail separately. The combined schema kept the charges' accuracy within noise (proposal).

The enum keeps the tested words `income` and `fund`. `toStoredReading` maps them to the app's `income_recognised` and `capitalised`, so the stored reading uses the code names of `financing_treatments`.

### 2. The stored treatment, in the same `version: 1`

```
treatment: {
  value: 'income_recognised' | 'capitalised'
  decided: 'decided' | 'proposed' | 'unknown'
  from: IsoDate | null
  sentence: string          // trimmed, at most 500 characters
} | null
```

`toStoredReading` writes `treatment: null` when the answer says `not_stated`, or when the sentence is missing, empty or over 500 characters. A treatment without its sentence is never suggested, because #133 requires that the sentence is always shown. `from` goes through the same date check as a period's start.

The field is added as `basis` was in change 1: `treatment` defaults to `null`, and `version` stays `1`. A reading stored before this change parses unchanged and has no treatment. Its document is not read again: the rule "a document is read once" stands, and Plus isn't sold yet (#303), so production has at most a handful of such readings. The correction page's save parses and writes the whole reading, so it keeps the treatment.

*Alternative:* `version: 2`. Rejected: change 1's schema has `z.literal(1)`, so a deploy rolled back to it would fail to parse every new reading. Zod drops keys it doesn't know, so with `version: 1` the old code still reads the new rows and ignores the treatment.

### 3. The comparison is pure (`treatment.ts`)

```
treatmentSuggestion(
  treatment: StoredTreatment | null,
  flat: { treatments: Period<FinancingTreatment>[]; ownedFrom: IsoDate | null },
): TreatmentSuggestion | undefined
```

The result is `undefined` when there's no treatment, otherwise `{ treatment, sentence, latest, status, month }` with the following `status`:

| Document | Flat's latest period | `status` |
|---|---|---|
| decided | none | `set` |
| decided | a different treatment | `change` |
| decided | the same treatment | `same` |
| proposed | any | `proposed` |
| unknown | any | `undecided` |

The latest period is the last by start, whether it is in effect today or starts later. A later period is the user's newest decision, so a document that disagrees with it is worth showing.

*Alternative:* compare in the month of `from`. Rejected: no tested document printed a start, so the rule would almost never apply, and the form's own date rules already refuse a month before the latest start.

`month` is the first of `from`'s month, or the flat's first ownership month when that is later (as the charges do in "What a charge invoice suggests"). It is `null` without `from`. It is computed only for `set` and `change`.

`getChargeInvoice` (`view.server.ts`) adds `treatment: treatmentSuggestion(…)` to the `read` view. `loadFlat` already reads `recurring.forProperty`, which holds the treatments, so no query is added.

### 4. The card's part

`ChargeInvoiceCard` gets a part below the charges, for every reading kind: the heading *Rahoitusvastikkeen käsittely*, the sentence in quotation marks, "Dokumentin mukaan: *Tuloutettu*", "Asunnolla: *Rahastoitu* 1.1.2025 alkaen" or "Asunnolla: ei asetettu", and one line or button per status. The button is a link (`Link` with `search`), so it works before hydration and in a new tab. *Aseta käsittely* follows the wording rule "Muuta starts a new validity period": *Muuta* when a treatment is set, *Aseta* when none is, as the charge amounts page says.

The card keeps its title *Vastikkeet laskulta*, approved in change 1, even on a notice. Whether it should read *Vastikkeet dokumentista* is left as an open question for the sv/en wording review.

### 5. The form filled in from the address

The route `amounts/treatment.tsx` gets `validateSearch` with a Zod schema whose fields each `.catch(undefined)`, so a value it doesn't accept is dropped and the rest is kept:

```
treatment?: 'income_recognised' | 'capitalised'
from?:      IsoDate, the first of a month
document?:  a document id
```

`TreatmentForm` gets `initial?: { treatment?, from? }` for its `defaultValues`, with the date shown as the field takes it (the format `parseFiDate` reads, as forms that open with a date do), and `fromDocument: boolean` for the note. With `document` set, `onDone` and `onClose` go to `/properties/$propertyId/documents/$documentId`, and saving invalidates the router, so the card is computed again from the saved treatment. The route doesn't load the document: a document that isn't the flat's leads to its own page's "not found", and the saved treatment is the flat's either way.

Nothing on the server changes for the form: `setFinancingTreatment` checks the session, the right to record, the date and the latest start as it does now. So setting a treatment from a document is a `financing_treatment.set` change with the usual notification. The change history doesn't link it to the document, which is acceptable because the user saw and saved the values themselves.

*Alternative:* an accept on the card with a month picker, recorded as `charge_invoice.treatment_accepted` with the document as its record. Rejected by the user: more server code, and a second place that sets the treatment.

### 6. The capture

`CHARGE_INVOICE_ANSWERS` in `platform/ai.server.ts`:
- `charge_notice` gets a decided income treatment with a fictional sentence
- `charge_invoice` and the other answers get `not_stated`
- new `charge_notice_proposed` (proposed) and `charge_notice_capitalised` (decided, capitalised, `from: '2027-01-01'`)

### 7. Logging and privacy

Nothing new is logged. `charge_invoice.read` keeps ids and counts and never a treatment or a sentence. The privacy notice's paragraph on charge invoice readings adds "rahoitusvastikkeen käsittelyn ja lauseen, josta se luettiin" (sv, en likewise), `PRIVACY_DATE` moves to the day of the change, and the record of processing (1.12) names the treatment and the sentence in *Data*. The terms already say that Kotivalo Plus reads "taloyhtiön asiakirjoja" and that a suggestion is checked before saving, so `TERMS_VERSION` stays at 5.

## Risks / Trade-offs

- [The model takes the loan share payments' treatment for the financing charges', most likely in a capitalising company] → the prompt warns against it, the sentence is always shown, and the user saves the form themselves. No capitalising company's document has been tested; the risk stays open on #133.
- [The treatment set from an old document reverts a newer decision] → the comparison uses the latest period, the card shows its start, and the form refuses a month before the latest start.
- [The combined schema writes an invoice's total as one maintenance line] → seen 2 times in 51 invoice readings, all in one batch, and not seen with the old schema in 36. When there is no other line, the sum check doesn't catch it. The card shows the old and the new amount, so a jump such as 436,80 € → 657,60 € is visible before accepting. If it recurs on staging, the fallback is the second request of decision 1.
- [Readings stored before this change never get a treatment] → acceptable while Plus isn't sold. The user can delete the document and add it again.
- [The month is almost always empty] → the form's hint already says the treatment usually starts at the housing company's financial year, and the sentence often names the year.

## Migration Plan

No migration: the treatment is a new key in the stored JSON. A deploy rolled back to change 1's code reads the new rows and ignores the treatment. A correction saved during the rollback would drop it, because the old code writes back only the keys it knows; the card would then show no treatment for that document. That is acceptable for the short time a rollback lasts.

## Open Questions

- The card's title on a notice (*Vastikkeet laskulta*), see decision 4.
- A capitalising company's notice and a Swedish one: test on staging when one is available.
