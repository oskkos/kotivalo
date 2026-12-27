## ADDED Requirements

### Requirement: A PDF receipt on the page on wide screens
In a window 1200 px or wider, the details of an entry with a PDF receipt SHALL show the PDF in the browser's own viewer inside the page, with the button that opens it in a tab of its own, as a document's details do ("A document's file on the page on wide screens"). In a narrower window the PDF SHALL NOT be fetched before the user opens it.

#### Scenario: A PDF receipt beside the entries
- **WHEN** Annika opens an entry with a PDF receipt in a window of 1280 × 800 px
- **THEN** the entry's details show the receipt in a frame of its own, and the button that opens the PDF
