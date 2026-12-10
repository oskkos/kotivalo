## Why

The first UI review pass (#109) left findings 20–25 for after go-live (#174). They are small, but each one makes a page read worse than it should: the same fact said twice side by side, a link to an empty page, an error that doesn't say what is wrong, a destructive action above help, and a dead end on the empty year summary. Kotivalo is live now, so these are the next polish to land.

## What Changes

- **The same fact twice:**
  - The year summary's flat card leaves out its housing company line when neither the name nor the Business ID is given. The dashed chip *Taloyhtiön tiedot puuttuvat* already says so. A card with one of the two keeps the line with the one it has.
  - On the rent payments page, a month that is not due yet says its due date once: the chip keeps *Erääntyy 5.12.*, and the line under the month says the expected rent and that no payments are recorded (*890,00 € · ei kirjattuja maksuja*), the way a late month already does.
  - On the Tenancy page, the rent card lists its rent periods only when it has more than one. With one period the header already says the rent and its start date.
  - A document whose name is its kind's name (`Vuokrasopimus`, kind *Vuokrasopimus*) shows no kind on its row on the documents page and in the *Dokumentit* section of the flat details page. Rows with any other name keep the kind.
- **_Käyttömaksut kuukausittain_** is shown on the flat details page only when the flat has or has had a usage charge. Without one, the page would only say there is nothing to show.
- **An empty email field** at sign-in and in the sharing invitation says *Kirjoita sähköpostiosoite.* (a new reason `email_required`) instead of *Tarkista sähköpostiosoite…*.
- **Account page hierarchy:** *Lataa tiedot* becomes an outlined button, so the yellow accent no longer makes it the page's most prominent element. Help and support moves above *Poista tili*, which is the last section before *Kirjaudu ulos*.
- **The empty year summary** offers *Lisää asunto* when the user has no flat at all, opening the add flat form. A user who has flats but no share that year still gets the explanation and the year buttons.
- **Ownership history:** each owner's part of a split (`Jussi Laine 50 %`) stays on one line; a long split wraps between owners, never inside a name.

No tables are added or altered. No new personal data, and nothing that users agree to changes: neither the privacy notice nor `TERMS_VERSION`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `year-summary`: "The year summary page": the card's housing company line is left out when both details are missing; the empty page offers *Lisää asunto* to a user with no flat.
- `rent-payments`: "The rent payments page": a month that is not due yet shows its due date once.
- `tenancies`: "The tenancy page": the rent card lists its periods only when there are more than one.
- `documents`: "The documents page": a row leaves out the kind when the name is the kind's name.
- `properties`: "The flat details page": *Käyttömaksut kuukausittain* only for a flat with usage charges.
- `authentication`: "Sign in with an emailed code": an empty address is refused with `email_required`.
- `account`: "The account page": the order of the sections, and *Lataa tiedot* not as the most prominent button.

The ownership history's line breaks are presentation only; "Showing a flat's ownership history" is unchanged.

## Impact

- UI screens, with the Design canvas screen named in each component's header: the year summary (*VerotAsunnot*, *VerotEiOsuutta*), the rent payments page (*Vuokranmaksut*), the Tenancy page's rent card (*Vuokrasuhde · vuokra ja muutokset*), the documents page (*Dokumentit*) and the flat details page's *Dokumentit* and *Käyttömaksut* sections (*Asunnon tiedot*), the sign-in email step (*SignInEmail*) and the sharing invitation (*Jakaminen*), the account page (*TiliKevyt*) and the ownership history (*OmistusJakaminen*). The canvas has none of the findings' fixes; the canvas itself is not changed.
- Code: `features/year-summary/YearSummaryPage.tsx`, `features/rent-payments/RentPaymentsPage.tsx`, `features/tenancies/RentCard.tsx`, `features/documents/DocumentsPage.tsx` (`DocumentRowItem`, shared with the details page), `features/properties/FlatDetailsPage.tsx`, `features/authentication/schemas.ts`, `src/lib/reasons.ts`, `features/account/AccountPage.tsx`, `features/data-export/DownloadButton.tsx`, `features/ownership/labels.ts`.
- Messages: `reason_email_required` and a changed `rent_row_due` in all three languages; the year summary's *Lisää asunto* reuses `property_add`.
- The user guide: the pages showing the account page, the year summary, the rent payments page and the Tenancy page get their citations rehashed and, where a sentence describes a changed detail, a corrected sentence; screenshots are recaptured by CI.
- No dependencies, schema, server functions or platform code change.
