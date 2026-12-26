## Why

A housing company's notice, general meeting invitation or minutes is often several pages long, and what matters to a landlord (a renovation and what it costs, a permission to collect extra charges, an inspection of the flats, a deadline) is easy to miss in it. Kotivalo already reads these papers for the charges and the financing charge treatment; the same reading can say in a few lines what the paper means for the owner (#309).

The decisions were made on #309 on 2026-12-26: the summary is made **automatically, in the same call** that reads the charges, so it costs no extra pages. The combined prompt was tested the same day with 24 papers (`~/kuittitesti/yksikutsu.ts`, then the tightened prompt in `yksikutsu2.ts`): the existing fields were read as well as with today's prompt (72 of 76 against 71 of 76; then 26 of 27 on the problem papers), and the tightened prompt left out people's names, charge prices and decisions told as done.

## What Changes

- **The reading of a housing company paper also gives a summary**: at most 8 short points, the most important first, each marked *Päätetty*, *Ehdotettu* or *Tiedoksi* with the page it is on, and the dates the paper names for something that happens or must be done, with the time when given. It is written in the paper's own language, and is empty when nothing in the paper matters to a landlord.
- **The card shows the summary first**, under the part *Tiivistelmä*, with the dates under *Päivämäärät*, then the charges and the treatment as now. The card says that the summary is made by AI and is to be checked from the paper; the paper's file is on the same page.
- **The summary can be corrected**: *Korjaa tiivistelmä* opens a page where those who may record change or remove a point or a date, because the test had a wrong year in one point. New points can't be added. The card then says that the summary has been corrected.
- **Every point and date is checked before it is stored**; a point that fails is left out, and a summary that can't be parsed spoils nothing else of the reading.
- **Papers read before this change have no summary** and are not read again for one.
- **A housing company paper's call to the provider may take up to 45 seconds** instead of 20. Papers of 11–12 pages took over 20 s in the test, also with today's prompt; a receipt keeps 20 s.
- **The information dialog and the Plus line** say that the paper is also summarised.
- **The prompt tells the model more firmly that an invitation only proposes the financing charge treatment**: without it the combined prompt lost the proposal in 3 of 7 readings of one invitation, with it none in 5.

Not in this change: reminders from the dates, a summary on request (a button) or for a paper already read, summarising leases or documents of the kind *Muu*, translating the summary to the reader's language, and any change to what is read of the charges, the name or the date.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `charge-invoice-reading`:
  - "What a charge invoice reading holds": the summary and the dates are read in the same request and stored with the reading; the reading asks for no people's names, and a summary may still name one
  - "Charge invoice reading comes with Kotivalo Plus": the Plus line says that papers are summarised
  - "Choosing whether charge invoices are read": the dialog says that a housing company paper is also summarised
  - new "A housing company paper's summary" (what is asked, the checks, papers read before) and "The summary on the card" and "Correcting a paper's summary"
  - "Reading a housing company paper again": not after the summary has been corrected
- `ai-services`:
  - "When the AI provider fails": 45 seconds for a housing company paper, 20 for a receipt
- `privacy`:
  - "The privacy notice": the stored reading includes the summary and the dates

## Impact

- **Tables**: none added or altered, no migration. The summary and the dates are keys in the reading's JSON in `charge_invoice_readings.reading` (`version` stays 1; a reading without them was made before the summary).
- **UI screens**: the document's details page, its card *Luettu tekoälyllä*. The Design canvas has no screen for the card, so the summary has none either. A new page *Korjaa tiivistelmä* (`documents/$documentId/summary`), like *Korjaa vastikkeet*, also without a canvas screen.
- **Code**: `features/charge-invoice-reading/` (the prompt and schema, the checks in `stored-reading.ts`, the view, the card and the correction), `server/ai/ai.ts` and `server/platform/ai.server.ts` (a per-request timeout), the capture's answers, the messages in three languages, the privacy texts, the guide page *Dokumentit*.
- **Dependencies and secrets**: none new.
- **Personal data**: new stored data: the summary's sentences and the dates, with the user's corrections, kept with the reading as long as its document and seen by those who see the card. The prompt asks for no names, but a model may still write one. The privacy notice and the record of processing say so (`PRIVACY_DATE`). The same file goes to the same subprocessor for the same feature, so `TERMS_VERSION` stays as it is.
- **Cost and limits**: no extra call and no extra pages; a reading's answer is longer, at the same price per page. A slow paper keeps the server function waiting up to 45 s, which Workers allows (wall time while waiting on a fetch is not CPU time).
