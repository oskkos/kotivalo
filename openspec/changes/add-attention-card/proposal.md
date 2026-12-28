## Why

A landlord has to open each flat to find what needs doing: a deposit to return, rent not paid, a tenancy that ends in a few days, charges or housing company details that the form 7H figures need. The flats list should say it in one place (#338, split from #323), on a computer and on a phone.

## What Changes

- A list of what needs attention, worked out when the flats list opens from the data already stored. Nothing is stored and nothing is sent.
- What it lists: a deposit not returned, rent not paid, a tenancy ending within 14 days with no next tenancy, a flat that has never had charges, financing charges without a treatment, and missing housing company details. Only things the user can do something about: a vacant flat is not listed, and neither is the tax season.
- An item goes away only when its matter is done or its day has passed. Nothing can be dismissed.
- Only flats the user hasn't archived and can record on: owners, and members with recording rights, as the email reminders. A read-only flat over the free tier's limit is left out.
- Free for everyone. The email and push reminders stay Plus; the list costs nothing to run.
- Up to five items are listed one by one. With more, items of the same kind on several flats become one row that opens in place to show the flats. Unpaid months of one tenancy are always one item.
- In a window 1200 px or wider: a card *Vaatii huomiota* in the right column under this month's rent summary, as on the board. In a narrower window: one row under the rent summary, "3 asiaa vaatii huomiota", that opens the same list in a dialog. Nothing is shown when nothing needs attention.
- The user guide's flats page describes it.

## Capabilities

### New Capabilities
- `attention`: what needs the user's attention across their flats, its rules per kind, the grouping, and how the flats list shows it.

### Modified Capabilities
- `layout`: "The flats list on wide screens" also has the attention card in the right column, and the cards take the whole width only when neither the rent summary nor the card is shown.

## Impact

- **Tables:** none added or altered. The list reads flats, access, plan standing, tenancies with their periods, rent payments, charges and their treatments, and deposit returns.
- **Code:** new `src/features/attention/` (pure rules, server code, server function, components); the flats list route `src/routes/index.tsx` loads it, and `PropertyList.tsx` gets a slot for it. It reuses `rentMonths` (rent-payments), `pendingReturns` and `returnDeadline` (deposits), `neverHadCharges` and `chargeMonth` (recurring-amounts), `canRecordIn` and the plan summary (plus).
- **Performance:** the flats list makes a fixed number of extra queries, whatever the number of flats.
- **UI:** the flats list (`/`). Design canvas board `Levea1920Asunnot`, section "Leveä näyttö 1920 px (#323)"; the board has no phone version of the row or the dialog. The board's rows *Ei vuokralaista* and *Taloyhtiön tiedot puuttuvat* differ: the first is left out, the second is kept.
- **Messages:** new messages in Finnish, Swedish and English, using the term bank's words.
- **Privacy:** no new kind of personal data; the list shows tenants' names that the flat's pages already show.
- **Guide:** `docs/guide/src/content/docs/asunnot.mdx` and its translations, with a capture of the card.
