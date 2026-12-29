## MODIFIED Requirements

### Requirement: The credit transfer part of a rent invoice
Each page of a rent invoice ("What a rent invoice shows") SHALL end with a credit transfer part, laid out after the banks' credit transfer form (*tilisiirto*) but not to its measures, with its labels in the PDF's language only. It SHALL show the payee's IBAN in groups of four, the payee's name, the payer and the flat's address, the reference, the due date and the amount to pay a month. For a run of one month the due date SHALL be that month's; for a longer run the due date field SHALL say that the due dates are listed above. The payer SHALL be every tenant's full name, joined in the PDF's language, when the names fit on one line of the payer's box, and otherwise the first tenant's full name followed by *ja muut* (*m.fl.* in Swedish, *and others* in English); the payer in the upper part of the page ("What a rent invoice shows") SHALL always name every tenant. Under them SHALL be the bank barcode ("The virtual barcode and the bank barcode on a rent invoice") and, on one line directly below it, the virtual barcode's digits. This differs from Finance Finland's bank barcode guide, which says human-readable text should not be printed directly above or below the barcode; the owner chose it so that the payer can key the digits in.

**No Playwright test:** the credit transfer part is drawn into the PDF in the browser; Vitest tests the document model.

#### Scenario: A page of one month
- **WHEN** the invoice for February 2027 of `Aino Koski`'s tenancy is made, with `949,00 €` due `5.2.2027`
- **THEN** its credit transfer part shows `FI21 1234 5600 0007 85`, `Annika Laine`, `Aino Koski`, `4820 39152`, `5.2.2027` and `949,00`

#### Scenario: A page of several months
- **WHEN** the invoice for February to May 2027 of `Aino Koski`'s tenancy is made, all four months `949,00 €`
- **THEN** its one page's credit transfer part shows `949,00` and says the due dates are listed above

#### Scenario: Two payers fit on the credit transfer part
- **WHEN** the Finnish invoice of the tenancy of `Aino Koski` and `Mikko Lehtinen` is made
- **THEN** the payer is `Aino Koski ja Mikko Lehtinen` both in the upper part and in the credit transfer part

#### Scenario: Payers that don't fit are shortened
- **WHEN** the Finnish invoice of a tenancy of `Aino Koski`, `Mikko Lehtinen`, `Maria-Elisabeth Lindström-Virtanen` and `Pekka Virtanen` is made
- **THEN** the upper part names all four, and the credit transfer part's payer is `Aino Koski ja muut` with the flat's address below it
