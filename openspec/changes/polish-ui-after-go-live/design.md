## Context

Issue #174 collects findings 20–25 of the first UI review (#109). Each is a few lines in one component, but they touch seven specs, so they go through one change with the specs updated alongside. Nothing here reads or writes data differently: every fix is in a page component, a pure helper or a Zod schema, with one new reason code.

## Goals / Non-Goals

**Goals:**
- Say each fact once on the year summary card, the rent payments page, the rent card and a document row.
- Hide a link that can only lead to an empty page, and give the empty year summary a next step.
- Make the sign-in and invitation email error say what is wrong.
- Put the account page's actions in order of how often and how safely they are used.
- Keep an owner's name and share together on a line.

**Non-Goals:**
- The year summary PDF keeps its housing company line, *Taloyhtiö ja Y-tunnus puuttuvat* included: its flat page lists the checks as text further down, not as a chip beside the line, and a printed page should name what is missing where the details belong.
- No change to the flats list's owner line or the details page header beyond what `splitText` gives them.
- No other empty-state work (#174 names only the year summary).

## Decisions

1. **The year summary card drops the line, not the chip.** The chip is the check ("Checks in the year summary") and also covers the apartment number, which the line never mentions; the line with neither detail adds nothing to it. When one detail is given, the line stays ("As Oy Rantatie 15 · Y-tunnus puuttuu"), because it shows the detail that is there and which one is missing. *Alternative:* keep the line and drop the chip for a card whose only check is `details_missing`. Rejected: it would make the chip's appearance depend on another line, and the dashed chip is how every other missing detail is marked.

2. **The rent payments row names the amount instead of the date.** For a month that is not due, the chip keeps *Erääntyy 5.12.* (the status, as on the rent card and the flats list), and `rent_row_due` becomes "{amount} · ei kirjattuja maksuja" with the month's expected rent, mirroring `rent_row_late` ("Eräpäivä {date} · ei kirjattuja maksuja") and `rent_row_paid` ("{amount} · maksettu {date}"). *Alternative:* change the chip to *Odottaa* and keep the date in the line. Rejected: `statusText` is shared with the rent card and the month page, where the date is the only place it appears.

3. **The rent card's list needs two periods.** The list is shown with `rents.length > 1`, the same condition as *Peru viimeisin muutos*, so the undo always sits under the list it undoes.

4. **A document row compares its name with `kindLabel[kind]()`** in `DocumentRowItem`, trimmed and with `toLocaleLowerCase()` in the viewer's language, and leaves the kind out when they match. A pure helper `documentLine(document)` in `features/documents/kinds.ts` returns the parts, so Vitest covers the comparison without rendering. The comparison is with the singular kind (`documents_kind_lease`, *Vuokrasopimus*), not the group heading. A name in another language than the viewer's (a Swedish user's `Hyresavtal` read in Finnish) keeps its kind; that is correct, since the two words differ on screen.

5. **The usage charges months link follows `view.usageCharges.length > 0`.** `getFlatDetails` already reads every usage charge of the flat, ended ones included, so a flat whose charges have ended keeps the link to their past months. No server change.

6. **`email_required` is checked in `emailSchema` before the format,** with `.trim().min(1, reason('email_required'))` ahead of `.max()` and `z.email()`. `emailSchema` is shared by the sign-in step and the sharing invitation (form and `inviteInput`), so both get the reason; the server functions' `inputValidator`s use the same schema, so a request with an empty address is refused with it too. The tenancy's optional tenant email has its own schema and is untouched. The reason is a `FieldReason` with `reason_email_required` in all three languages.

7. **The account page's order and the export button.** `AccountPage` renders `DataSection`, then `SupportCard`, then `DeleteSection`, then *Kirjaudu ulos*. `DownloadButton` becomes `variant="outlined"` with the default `primary` colour and keeps its 48 px pill shape. *Alternative:* keep the order and only tone down the button. Rejected: #174 names both, and deleting an account is a once-in-a-lifetime action that shouldn't sit above help.

8. **An owner's part stays on one line with non-breaking spaces.** `splitText` replaces the spaces inside each part (`Jussi Laine 50 %`) with ` ` before joining the parts with ` · `, following the rule that an amount stays with its label. The parts are short (a display name and a share), so a part never needs to break on a 390 px screen. *Alternative:* render each part as an inline-block `<span>`. Rejected: `splitText` returns a string used in three places (the ownership history, its undo dialog and the change form's confirmation), and the string fix covers all of them.

9. **The empty year summary offers *Lisää asunto* only to a user who sees no flat** (own share chosen, no cards and nothing in "Not included"). A user who has flats but no share that year has nothing to add; the year buttons and the explanation are their next step. The button reuses `property_add` and the flats list's accent style, and links to `/properties/new`. At the free tier's limit a user already has a flat, so the button is never offered when adding would be refused.

## Risks / Trade-offs

- [Tests and guide pages that assert the old texts or order] → Each group runs the Vitest files and Playwright specs of the pages it touches; the guide group rehashes the changed requirements with `pnpm guide:hash` and fixes any sentence that describes the old detail.
- [A long display name with a share no longer wraps inside the owner line] → Display names are capped at 50 characters by `displayNameSchema`; a part of that length is about the width of the 390 px column. If a real name overflows, `overflowWrap: 'anywhere'` on the history row is the fallback.
- [`rent_row_due` changes its variables (`date` to `amount`)] → `messages.test.ts` checks that every language has the same variables, so a missed translation fails.
