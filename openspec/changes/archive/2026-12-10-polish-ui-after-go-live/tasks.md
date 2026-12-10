## 1. Sign-in: an empty email address

- [x] 1.1 Add `email_required` to `FieldReason` in `src/lib/reasons.ts` and `reason_email_required` ("Kirjoita sähköpostiosoite.") in Finnish, then Swedish and English with the `translate` skill
- [x] 1.2 `emailSchema` in `features/authentication/schemas.ts`: `.trim().min(1, reason('email_required'))` before the length and format checks (design 6)
- [x] 1.3 Vitest in `schemas.test.ts`: "An empty address asks for one" (`''` and `'   '` give `email_required`) and "A malformed address is refused" (`annika@` gives `email_invalid`), in `describe('Sign in with an emailed code')`; adjust the existing `email_invalid` cases that used an empty string; check the sharing invitation's tests still pass
- [x] 1.4 Playwright in `e2e/sign-in.spec.ts` (or the spec that holds "Sign in with an emailed code"): an empty field shows "Kirjoita sähköpostiosoite." and no code is requested

## 2. The year summary: the company line and the empty page

- [x] 2.1 `YearSummaryPage.tsx`: leave the company line out when neither the name nor the Business ID is given (design 1); the PDF is unchanged
- [x] 2.2 The empty page offers *Lisää asunto* (`property_add`, accent, link to `/properties/new`) when the own share is chosen and the user sees no flat (no cards, nothing not included) (design 9)
- [x] 2.3 Component tests in `YearSummaryPage.test.tsx`: "A card without housing company details", "A card with only the housing company's name", "A user without flats is offered to add one", and no *Lisää asunto* for Jussi in "No share in any flat"
- [x] 2.4 Playwright in the year summary spec: a new user without flats opens Taxes, selects *Lisää asunto* and lands on the add flat form; update any assertion of *Taloyhtiö ja Y-tunnus puuttuvat* on a card

## 3. The rent payments row and the rent card

- [x] 3.1 `rent_row_due` becomes "{amount} · ei kirjattuja maksuja" with the month's expected rent (`formatMoney(row.expected)`) in `RentPaymentsPage.tsx`, in all three languages (design 2)
- [x] 3.2 `RentCard.tsx`: the list of rent periods only when `rents.length > 1` (design 3)
- [x] 3.3 Component tests: "A month not due yet gives its due date once" (`RentPaymentsPage.test.tsx`) and "The rent card with one rent" (`RentCard.test.tsx` or the Tenancy page's test)
- [x] 3.4 Playwright: the rent payments spec checks the due month's line, and the tenancies spec the rent card with one rent; update assertions of "Eräpäivä" on a due row and of the one-period list

## 4. Documents and the usage charges link

- [x] 4.1 `documentLine(document)` in `features/documents/kinds.ts`: the row's parts, leaving out the kind when the trimmed name equals `kindLabel[kind]()` in the viewer's language, ignoring case (design 4); `DocumentRowItem` uses it
- [x] 4.2 `FlatDetailsPage.tsx`: *Käyttömaksut kuukausittain* only when `view.usageCharges.length > 0` (design 5)
- [x] 4.3 Vitest for `documentLine` ("A document named as its kind", case and spaces, another kind's name); component tests in `FlatDetailsPage.test.tsx`: "A flat without usage charges on the details page" without the link and "An ended usage charge keeps the months link"
- [x] 4.4 Playwright: the documents spec adds a lease named `Vuokrasopimus` and checks its row; the details page spec checks that a flat without usage charges has no *Käyttömaksut kuukausittain*

## 5. The account page and the ownership line

- [x] 5.1 `AccountPage.tsx`: `DataSection`, `SupportCard`, `DeleteSection`, then *Kirjaudu ulos*; `DownloadButton` as `variant="outlined"` in the primary colour (design 7)
- [x] 5.2 `splitText` in `features/ownership/labels.ts`: non-breaking spaces inside each owner's part (design 8); `overflowWrap: 'anywhere'` on the history row's split as the fallback for a long name
- [x] 5.3 Tests: a component test "Deleting the account comes after help and support" (`AccountPage.test.tsx`), Vitest that `splitText` joins parts with ordinary spaces and keeps each part unbroken; Playwright in the account spec for the order and the outlined button

## 6. The user guide

- [x] 6.1 With the `generate-user-guides` skill: rehash the citations of the seven changed requirements (`pnpm guide:hash`) in Finnish, Swedish and English, and correct any sentence that describes the old detail (the account page's order, the empty year summary, the rent card's list, the due month's line)
- [x] 6.2 `pnpm guide:check`, `pnpm guide:capture` for the touched pages, and `GUIDE_STRICT=1 pnpm guide:build`

## 7. Full runs

- [x] 7.1 `pnpm check:traceability`, the whole `pnpm test` and `pnpm test:e2e`, `pnpm lint` and `pnpm typecheck`
- [x] 7.2 Review with the `pr-review` skill

## 8. Archive

- [x] 8.1 `openspec archive polish-ui-after-go-live` as the PR's last commit (`docs(openspec): archive polish-ui-after-go-live`)
