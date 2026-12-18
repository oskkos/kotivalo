## Why

A landlord can't easily recognise a tenant's rent on a bank statement, and to give the tenant an invoice they write one by hand. #140 asks for a reference number per tenancy (*viitenumero*) and a rent invoice as a PDF. Both save time every month for a landlord with several tenancies, so they come with Kotivalo Plus (decided 2026-12-18, against the issue's original "free"). Like the statistics, they can be built before payments (#185).

## What Changes

- **A rent account per tenancy:** an owner sets the account the rent is paid to, a Finnish IBAN, and the account holder's name (*Saaja*), on the Tenancy page. A tenancy without one is offered the flat's latest account to start from. A tenancy keeps its own account, because the lease names it and co-owners may use any owner's account or a joint one.
- **A reference number per tenancy:** a Finnish creditor reference (8 random digits and a check digit with the weights 7-3-1), unique across Kotivalo, shown with its international RF form ready to copy. It is given when the tenancy's rent account is first saved and never changes. The landlord can't type a reference of their own yet.
- **A month's rent invoice as a PDF**, *Vuokralasku*: the payee and the account, the tenant and the flat's address, the due date, the month's expected rent with its parts (rent, a one-off rent, tenant fees), the total, the reference, the virtual barcode (*virtuaaliviivakoodi*, version 4) and the bank barcode drawn as Code 128.
- **A payment schedule as a PDF**, *Maksuaikataulu*: the months of a chosen period with their due dates and amounts, the account and the reference, without barcodes.
- **The language of the PDF** is chosen when downloading, defaulting to the user's own, because Kotivalo doesn't know the tenant's language.
- **Who:** owners set the account; owners and members with recording rights download the PDFs; everyone with access to the flat sees the account and the reference.
- **Comes with Kotivalo Plus:** on a flat no one's Plus covers, the Tenancy page shows a card with the Plus mark saying that the reference and the rent invoice come with Kotivalo Plus, and nothing is given or stored. The Plus card on the account page lists them.
- **Recorded and documented:** setting the account goes into the change history (without the account number); the account, the holder's name and the reference go into the data export, the privacy notice and the record of processing.

**Not in this change:** a reference typed by the landlord, a QR code, a foreign IBAN, an invoice for an earlier tenancy, sending the invoice by email, and matching payments by the reference (the bank connection, later).

## Capabilities

### New Capabilities

- `rent-invoices`: the rent account of a tenancy and setting it, the reference number and how it is formed, the rent card on the Tenancy page and its Plus rule, the month's rent invoice with its virtual barcode and bank barcode, the payment schedule, the PDFs' language, and who may do what.

### Modified Capabilities

- `plus`: _The Kotivalo Plus card on the account page_ lists the rent invoice; _The Plus mark in the app_ marks the Tenancy page's card on a flat Plus doesn't cover.
- `change-history`: _Recording a flat's changes_ records a tenancy's rent account set; _How a change reads_ names it.
- `data-export`: _What the data export contains_ adds a tenancy's rent account, holder and reference.
- `privacy`: _The privacy notice_ names the rent account and the reference, who sees them and how long they are kept.

## Impact

- **Tables:** `tenancies` gets three nullable columns: `rent_account_iban`, `rent_account_holder` and `reference` (unique). No new table.
- **Code:**
  - `features/rent-invoices/` (new): the pure functions (reference and RF, IBAN check, virtual barcode, Code 128C), the server functions, the card, the dialogs and the PDF documents.
  - `features/year-summary/pdf-render.ts`: the drawing parts both PDFs need (A4 page, logo, fonts, `pdfText`) move to a shared module; the year summary's PDF stays the same.
  - `features/tenancies/`: the repository reads and writes the new columns, and the Tenancy page shows the card.
  - `features/plus/`, `features/change-history/`, `features/data-export/`, `features/privacy/content/`.
- **Dependencies:** none. jsPDF is already loaded in the browser for the year summary, and the barcode is drawn from our own encoder.
- **Personal data:** a new kind: the payee's account number and name, which may be a co-owner's or someone else's. The privacy notice (`PRIVACY_DATE`) and `docs/privacy/record-of-processing.md` change. No new recipient, so `TERMS_VERSION` stays. The PDFs are drawn in the browser and never stored.
- **UI:** the Tenancy page (a new card), a dialog to set the account and a dialog to download; the account page's Plus card. The Design canvas has no screen for these; they follow the Tenancy page's existing cards.
- **Docs:** CONCEPT.md (§4.6, Plus contents; the data model), `docs/agents/current-state.md`, a new user guide page in three languages, the term bank (reference number, payee, rent invoice, payment schedule, virtual barcode).
