## Context

See the proposal. `wide-entries` and `wide-documents` made the shared parts: `DetailsPanel`, `PdfPreview`, the `wide` page width.

## Goals / Non-Goals

**Goals:** the paper and what was read from it on one screen from 1200 px.
**Non-Goals:** any change to what is read, suggested or accepted; the phone.

## Decisions

1. **The chosen file is shown from an object URL**, made in an effect and revoked when the file changes or the form closes. An edited entry's stored receipt is shown from its own address. A PDF goes in `PdfPreview`, as elsewhere. The picture is hidden with CSS below `lg`, and the image and the PDF's frame load lazily, so a phone does not fetch a stored receipt it does not show.
2. **The form becomes a grid from `lg` only when there is a file.** The picture is after the header in the DOM and before the fields, sticky, so the fields scroll beside it. Choosing a file must not remount the fields: the same tree is laid out in both cases.
3. **A paper is shown without the list when its card shows a reading.** The reading, the file and the list don't fit side by side at 1280 px, and checking a paper is a task of its own. The panel is the same component with the list hidden, and its close button returns to the list. Alternative, always hiding the list: going through documents one by one would be lost for leases and unread papers.
4. **The comparison is computed on the server with the suggestion** (`comparison.ts`, pure), from the same line matches, because the browser doesn't have the flat's charge periods. A row is a line of the invoice:
   - *Kotivalossa* (the boards' *Nyt*, which would be wrong for an invoice older than the flat's charges) is the flat's amount in the month the invoice's period is compared in; a per-occupant charge times the occupants of that month, and a line that stands for several charges their sum,
   - a line that is a new charge, needs a choice or has no charge in Kotivalo has no amount in Kotivalo and no difference,
   - the sum is shown only when every line has an amount and none waits for a choice.
   One table per period of the invoice that is compared; none for a paper that is not a charge invoice or when no line was read.
5. **The table shows only from `lg`.** On a phone the card's sentences already say the changes, and four columns of amounts don't fit.

## Risks / Trade-offs

- [The user reads the difference as something that will be saved] → the table is above the suggested changes, which name what is saved and from when, and nothing is saved before accepting.
- [A browser that can't show a PDF in a frame] → as in `wide-documents`; the form's PDF has a button that opens it in a new tab.
