## Context

The change `wide-entries` made the flat's page menu and the pattern of a chosen item beside its list: the item's route also loads the list, one page component renders both, and CSS hides the list below 1200 px. This change uses the same pattern for the documents. Files are served by the Worker after an access check, with `default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox`.

## Goals / Non-Goals

**Goals:**
- The board *Dokumentit* from 1200 px; the phone and tablet layouts unchanged.
- A PDF on the page for documents and receipts.

**Non-Goals:**
- Drawing PDFs with a library of our own (it would add hundreds of kilobytes for what browsers do).
- Checking a charge invoice beside its reading: the next change.

## Decisions

### 1. A document's route renders the list with the document beside it

As for the entries (`wide-entries`, decision 6). `DocumentsPage` takes `selected` with the document's id and its details. The list is the phone's own grouped list, not a table: the board keeps the groups, and a document has no figures to compare. Its rows become `CurrentLink`s, so the open one is marked.

### 2. The documents page without a chosen document shows only the list

The newest document is not opened by default, unlike the newest month of the income and costs: it would fetch a file of up to 10 MB that nobody asked for, and the page's address would not say which document is shown. The list keeps its 720 px column.

### 3. A PDF in a frame, with the open button beside it

`PdfPreview` renders an `iframe` with `loading="lazy"`, inside a box that is `display: none` below 1200 px: a lazy frame that isn't displayed is not fetched, so a phone doesn't download the PDF. The file's CSP stays as it is, `sandbox` included: Chromium's viewer was tried and shows a PDF with it. Firefox and Safari were not tried; a browser that can't show it leaves an empty frame, so *Avaa PDF* is always beside the frame.

*Alternative:* `<object>` with a fallback inside. Rejected: browsers don't agree on when they show the fallback, and it can't be tested for `sandbox`.

### 4. The group choice in the address

`?group=`, one of `DOCUMENT_GROUPS`; anything else, or a group without documents, means all. The state in the component would be lost when a document's route opens. It applies in every window, as the buttons do today.

## Risks / Trade-offs

- [A phone gets the list's rows with a document] → a few kB and one query, as for the entries.
- [Firefox or Safari may show an empty frame] → the open button; the user is asked to try them.

## Migration Plan

No data. Rolling back is redeploying the previous version.

## Open Questions

None. Decided without asking, for the user to check: no document is opened by default.
