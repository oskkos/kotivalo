## Context

The flats list (`src/routes/index.tsx`, `PropertyList.tsx`) loads the flats, their owners, the tenancy statuses, this month's rent and the plan standing. From 1200 px it shows this month's rent summary in a right column beside the cards (`wide-flats`, #323). The board `Levea1920Asunnot` puts a card *Vaatii huomiota* under the summary; #338 holds it.

What needs attention is known in several places today, each for its own page:
- the email and push reminders (`features/reminders/due.ts`): rent late, tenancy ending, deposit return, tax season. They are Plus only, and their windows and records decide when a message is **sent**: a rent late reminder is first sent at most 30 days after the due date;
- the Tenancy page's card *Vakuus palauttamatta* (`pendingReturns`, `features/deposits/deposit.ts`);
- the flat details page's prompt for charges (`neverHadCharges`, `features/recurring-amounts/charges.ts`);
- the year summary's checks (`features/year-summary/summary.ts`): months not fully paid, treatment not set, housing company details missing.

Agreed with the user while exploring on 2026-12-28: list only what the user can do something about, free, a single row with a dialog on a phone, nothing when empty, the reminders' rule for who sees a flat's items, and grouping only when there are many.

## Goals / Non-Goals

**Goals:**
- One pure function decides the items from loaded data, tested in Vitest without a database.
- The same list on a computer (the card) and a phone (a row and a dialog).
- Each item opens the page where it is handled, and goes away when it is done.

**Non-Goals:**
- Dismissing or snoozing an item, or storing anything about it.
- A vacant flat, the tax season, an unaccepted housing company paper's suggestion (#133), the occupants notice (#342): later kinds, if wanted. #342 could be one more kind.
- Changing the email or push reminders.
- Logging: the list is a read.

## Decisions

### 1. Worked out on the server, one pure function

`features/attention/items.ts` exports `attentionItems(input): AttentionItem[]`: flats with their tenancies (with periods), payments, charges with treatments, deposit returns and housing company details, the user's standing on each, and today. `attention.server.ts` loads that and calls it, and `getAttention` (`functions.ts`) returns the items.

- **Alternative:** compute in the browser from raw data, as this month's rent summary is. Rejected: two years of payments and every charge would go to the browser for a short list.

### 2. Reuse the domain rules, not the reminders' situations

The kinds are built from the functions the pages already use: `rentMonths` (rent-payments) for unpaid months, `pendingReturns` and `returnDeadline` (deposits), `neverHadCharges` and `chargeMonth` (recurring-amounts) for charges and treatments, and the year summary's three housing company details. So the card and the page it opens can't disagree.

- **Alternative:** the reminders' situation finders (`rentLate`, `tenancyEnding`, `depositReturn`). Rejected: they carry the windows and subjects of sending. `rentLate` looks back only 60 days, and `depositReturn` stops at the deadline, where the card keeps the item.
- A deposit counts from its last rent day, as the Tenancy page's card (`pendingReturns`: today or earlier), not from the day after as the email.

### 3. Unpaid rent and treatments from January of the previous year

The months from 1 January of the previous year to the current month: the years whose tax figures are still open. A user who adds a tenancy that started years ago isn't told about months long settled outside Kotivalo. The rent item of several months opens the rent payments page of the oldest month's year, where *Merkitse vuosi maksetuksi* (#298) is.

- **Alternatives:** every month since the tenancy started (a new user's list would fill with history), or the reminders' 30 days (an old unpaid month would vanish from the only place that shows it across flats).

### 4. Whose flats: `canRecordIn`

A flat counts when the user hasn't archived it and `canRecordIn(standing)` holds for their standing from the plan summary (`planRepository(db).summary`). That covers owners and members with recording rights and leaves out read-only flats, as the forms behind the items do. No item opens a page that refuses its action.

### 5. Free

No Plus check. The list costs a few queries when the flats list opens, unlike the reminders, which send email and push.

### 6. Grouping is a second pure function

`attentionRows(items)` returns rows: each item alone when there are at most `ATTENTION_ROWS_SHOWN` (5), else a group row per kind found on two or more flats, with its items in it. The unpaid months of a tenancy are one item already in `attentionItems`, so the grouping never sees months. The count shown on a phone is `items.length`.

### 7. Loading

`getAttention` runs in parallel with the list's other loaders. It reads the user's flats with access (`listForUser`), the plan summary, the tenancies with periods and payments (`loadTenancyData`), the charges with treatments (`recurringAmountRepository.forProperties`) and the deposit returns (`depositReturnRepository.forProperties`): a fixed number of queries for up to 90 flats (`MAX_IDS_PER_QUERY`). Payments are read for all years and filtered in the function. With 1–10 flats that is a few hundred rows; reading by year is left for when it shows in the timings. Today is the date in Finland (`isoDateInFinland`).

The page's budget: during SSR all the list's server functions run in one Worker invocation, and D1 allows 50 queries per invocation on the Free plan. Measured on a real page load of `/` with a let flat that has a tenant fee, `getAttention` took the page to 49 queries (50 when the session is due its daily refresh), 16 of them eight reads of the same session (two queries each). So a GET request reads its session once (`platform/shared-session.server.ts`) and the plan summary reads the user's Plus once: 33 queries (34 with the refresh). `src/routes/index.server.test.ts` runs the page's own loader and keeps it at 40 or fewer.

- The shared read is keyed to the request object, so it ends with the request and no other request finds it. Only GET shares it: everything that signs in or out or changes the user is a POST, where each call reads again. A failed read is not remembered.
- **Alternative:** one server function that loads the flats, the plan and the tenancies once for the whole list. Left for when the budget is short again: it rewrites the list's other loaders.

### 8. One list, two frames

`AttentionList` renders the rows and groups (a group is a button with `aria-expanded` showing its items under it). `AttentionCard` (from 1200 px) and `AttentionRow` with its `Dialog` (narrower) both render on the server, and CSS shows one of them (no `useMediaQuery`, CLAUDE.md "Wide screens"). `PropertyList` gets a slot `attention`: the card goes in the right column under `summary`, the row after `summary`. The right column exists when either is shown. Each item's page is one function, `attentionPath(item)`, as `reminderPath` is for the reminders. The dialog is the theme's `Dialog` with a close button, closed when an item is selected. The sheet from the bottom (`Drawer`, as `HolderChoice` uses) was the alternative; a dialog is what the user asked for.

### 9. Messages

The kinds' texts in Finnish first, then Swedish and English with the term bank's words (*vakuus*, *vuokra*, *vastike*, *rahoitusvastike*, *taloyhtiö*, *Y-tunnus*); a count with its noun keeps a non-breaking space.

## Risks / Trade-offs

- [Existing Playwright tests at 1280 px add flats without charges, so the card appears and the grid has two columns, not three] → the layout scenario now states flats with charges and housing company details; the UI group fixes the tests whose layout changes.
- [The flats list gets slower by one more server function] → its queries run in parallel with the others and are fixed in number; read the timing on staging before merging.
- [A list that is never empty for a user who doesn't know a detail, such as a Business ID] → each item opens the form where it is filled in; if it proves a nag, dismissing is a later change.
- [The card and the year summary's checks say the same thing in two places] → the card is a pointer, the checks stay the explanation; both come from the same rules.

## Open Questions

- The wording of the rows in Swedish and English: unchecked by a fluent speaker, as elsewhere.
