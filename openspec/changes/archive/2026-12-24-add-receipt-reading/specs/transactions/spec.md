## MODIFIED Requirements

### Requirement: Attaching a receipt
An entry SHALL be able to have one receipt: a JPEG, PNG or WebP image or a PDF, of at most 10 MB. The form's receipt card SHALL be its first section after the choice of income or expense, before the amount, on a new entry and an edited one alike. It SHALL open the device's camera or files from one button. Images SHALL be resized in the browser before upload so that their long edge is at most 2000 px; PDFs SHALL be sent as they are. The receipt SHALL be sent with the entry when it is saved, and the server SHALL check its type from the file's first bytes and store it under a generated key. A file of another type SHALL be refused with the reason `receipt_unsupported_type`, and a file over 10 MB with `receipt_too_large`; nothing SHALL be stored then.

#### Scenario: Logging an expense with a receipt photo
- **WHEN** an owner attaches a 4000 × 3000 JPEG photo to a new expense and saves
- **THEN** the entry has a receipt that is an image with a long edge of at most 2000 px, and the Entries page shows the receipt icon on the entry

#### Scenario: A PDF receipt is stored as it is
- **WHEN** an owner attaches a 300 kB PDF to a new expense and saves
- **THEN** the entry's receipt is that PDF, byte for byte

#### Scenario: A file that isn't an image or a PDF is refused
- **WHEN** an owner sends an entry with a text file renamed `kuitti.jpg` as its receipt to the server
- **THEN** it is refused with the reason `receipt_unsupported_type`, and neither the entry nor a file is stored

#### Scenario: A file over 10 MB is refused
- **WHEN** an owner sends an entry with an 11 MB PDF as its receipt to the server
- **THEN** it is refused with the reason `receipt_too_large`, and neither the entry nor a file is stored

#### Scenario: The receipt card comes before the amount
- **WHEN** an owner opens the new entry form of a flat
- **THEN** the receipt card is below the choice of income or expense and above the amount
