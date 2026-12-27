## Why

On a computer a flat's documents are a 720 px column: finding the right paper means opening one, going back and opening the next, and a PDF never shows on the page, only in a tab of its own (issue #323, its third view). The board for this view was agreed on 2026-12-26.

## What Changes

- From 1200 px, a document's details open beside the flat's documents instead of in their place: the grouped list on the left with the open document marked, its file and details on the right. The document keeps its own address. The documents page itself shows the list until one is chosen.
- From 1200 px, the file is on the page: an image larger than before, and a PDF in the browser's own viewer inside the page. *Avaa PDF* stays beside it for a browser that can't show a PDF inside a page. The same goes for an entry's PDF receipt.
- The choice of one group of documents is in the address, `?group=`, so that it stays when a document opens. It works the same in every window.
- From 1200 px *Lisää dokumentti* is at the top of the page and not at the bottom.
- Below 1200 px nothing changes but the address of the group choice.
- Left out of the board on purpose: the number of a PDF's pages (the app doesn't know it), and the counts on the group buttons.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `documents`: the group choice is in the address; new requirements for the list beside a document and for the file on the page.
- `transactions`: a new requirement for a PDF receipt on the page.
- `layout`: the documents pages use the wide column.

## Impact

- **Tables:** none. No schema change or migration.
- **Server:** a document's page also reads the flat's list of documents (one more query, also on a phone, because the server doesn't know the window's width). The response of a file is unchanged: its `Content-Security-Policy` already allows the app to show it in a frame, sandboxed.
- **Shared components:** `components/PdfPreview.tsx`, a PDF in a frame from 1200 px, loaded only when it is shown.
- **Features:** `documents/` (`DocumentsPage.tsx`, `DocumentDetails.tsx`, `kinds.ts`, their routes), `transactions/TransactionDetails.tsx`.
- **Messages:** the name of the PDF frame, in Finnish, Swedish and English.
- **Personal data:** none new.
- **UI screens and the Design canvas:** *1920 · Dokumentit* (`Levea1920Dokumentit`) on the row *Leveä näyttö 1920 px (#323)*.
- **User guide:** `dokumentit.mdx` and `tulot-ja-menot.mdx` in three languages.
