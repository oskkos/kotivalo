## Context

Every change to a flat's data already logs one `info` line after it succeeded (CLAUDE.md, "What every feature logs"): `transaction.created`, `tenancy.rent_changed` and about 50 others, each with the flat's id and the subject's id and no personal data. Those lines are the natural source of the change history: the event name is the kind, the ids are the subject. The log itself is useless for this (7 days, Cloudflare's dashboard, not queryable by the app), so the change gets a row of its own in D1.

Each feature builds its own deps in `functions.ts` from the request context (`userId`, repositories, `log`, `now`), and its server code (`<feature>.server.ts`) logs after the repository write returned. Flat coverage by Plus is one SQL fragment, `covered(db, propertyId)` in `server/db/plan.ts`; the details page's `FlatStanding` doesn't say whether a member's flat is covered (`member`), so coverage is read on its own. The daily cleanup is a pure list of delete statements in `server/db/cleanup.ts` run in one batch by `platform/scheduled.server.ts`. The developer reference finds log events by parsing calls `<x>.info('<event>', …)` with a literal first argument (`scripts/docs/logs.ts`), and today misses the five events chosen by a condition (`corrects ? 'tenancy.rent_corrected' : 'tenancy.rent_changed'`).

## Goals / Non-Goals

**Goals:**
- One place that logs a flat change and records it, so no call site can do one without the other.
- A test that fails when a new flat change logs without recording, or a recorded kind has no text or link.
- Store only ids and the kind; show the current data at read time.
- A fixed number of queries: one write per change, two reads for the details page, one per history page.
- The record that #198 needs: changes by actor and flat over a time window.

**Non-Goals:**
- What a change changed (before and after values): the record holds no amounts or text.
- Push notifications of changes (#198).
- Filters, search or muting on the history page.
- Recording on flats Plus doesn't cover (decided for #197), or history beyond 90 days.

## Decisions

### 1. Table `property_changes`

```
property_changes
  id           id()
  property_id  → properties.id, ON DELETE CASCADE
  actor_id     → user.id (no cascade: an account is anonymised, never deleted)
  kind         text, a ChangeKind (`transaction.created`)
  subject_id   text, nullable
  created_at   instant()
  index (property_id, created_at)
  index (created_at)                  -- the cleanup
```

`subject_id` is the id of the record the change's page shows (decision 4), or null when the page is the flat's own (charges, ownership, the flat's details, members). It isn't a foreign key: the subject may be deleted while its changes stay. The table goes into `CHILD_TABLES` of the flat deletion cascade test. One migration that only adds a table.

Name: `property_changes` / `propertyChanges` / feature `change-history`, following `property` as the code name for a flat. The UI says *muutos* / *Muutoshistoria*.

*Alternatives:* a generic `audit_log` across the app (most events aren't flat-scoped and nobody would see them); storing the subject's kind in a column (it follows from `kind`).

### 2. One helper: `recordChange`

```ts
// features/change-history/record.server.ts
export interface ChangeRecorderDeps {
  userId: string
  log: Logger
  changes: ChangeRepository
  now: () => Date
}
export async function recordChange(
  deps: ChangeRecorderDeps,
  kind: ChangeKind,
  fields: { propertyId: string; subjectId?: string } & LogFields,
): Promise<void>
```

It logs `kind` at `info` with `fields` (exactly the line the call site logs today), then inserts the row. Each feature's deps type gains `changes: ChangeRepository` (it already has `userId`, `log`, `now`), and each `deps.log.info('<flat change>', {…})` becomes `await recordChange(deps, '<flat change>', { …, subjectId })`. The extra log fields stay as they are.

`ChangeKind` is the union of `CHANGE_KINDS`, a constant in `kinds.ts`, so a typo is a type error.

### 3. Written after the change, guarded by coverage in the same statement

The insert is one `INSERT … SELECT … WHERE covered(property_id)` statement (Drizzle `insert().select()`), so an uncovered flat writes nothing and there is no read before the write. It runs after the change's own batch, not in it (decided for #197): putting it in the batch would mean every repository write (about 50, many through `atomicBatch()` and `periodWrite`) takes an extra statement and its callers' result indices shift. A failed insert is caught, logged as `change_history.record_failed` at `warn` with the flat's id and the kind, and the save still returns success.

*Trade-off:* a change can succeed without its row if the Worker dies between the two statements, or D1 refuses the second. The history is informational, so a rare gap is acceptable; a failed save with a row would be worse.

### 4. Kinds, their subjects and their pages

`kinds.ts` (pure, tested) maps every kind to the subject it points to:

| Kinds | `subject_id` | Opens | Details from the current data |
|---|---|---|---|
| `transaction.created/updated/deleted` | entry | entry details | category, amount |
| `rent_payment.recorded/deleted` | rent payment | the month's payments page (tenancy and month from the payment) | month, amount |
| `document.added/changed/deleted` | document | document details | title |
| `tenancy.*` (created, updated, ended, ending cancelled, removed, rent, one-off rent, occupants, fees) | tenancy | the Tenancy page | tenant's name |
| `deposit.return_recorded/updated/deleted` | tenancy | the deposit return page | tenant's name |
| `usage_charge.*` | usage charge | the usage charge | name |
| `recurring_amount.*`, `financing_charge.*`, `financing_treatment.*` | null | the charge amounts page | — |
| `ownership.*`, `sharing.invitation_accepted`, `sharing.access_removed`, `sharing.property_left` | null | Ownership and sharing | — |
| `property.created`, `property.updated` | null | nothing | — |

All of a tenancy's changes point to the tenancy, not to the fee or the rent period, so the link keeps working while the tenancy exists. A page "while it still exists" is decided by whether the subject's row is found (decision 5); a null subject's page always exists while the flat does.

Not recorded, listed in `NOT_RECORDED` in `kinds.ts` with a reason each:
- `property.archived`, `property.restored`, `plus.active_flat_chosen`: the user's own choice, not the flat's data
- `property.deleted`: the history goes with the flat
- `sharing.invitation_sent`, `sharing.invitation_cancelled`: a pending invitation isn't a member yet and is shown on the sharing page; `sharing.invitation_declined`: by someone without access
- every `info` event of a capability that isn't a flat's data (`account.*`, `authentication.*`, `privacy.*`, `reminders.*`, `backup.*`)

### 5. Reading: one query with the subjects joined by id

`changeRepository(db).latest(propertyId, { limit, before? })` reads rows newest first (keyset on `(created_at, id)` for *Näytä lisää*), with:
- the actor's name through `personName()` (null for a deleted account)
- `LEFT JOIN`s on `subject_id` to `transactions`, `rent_payments`, `property_documents`, `tenancies` and `usage_charges`, each also on `property_id`, selecting the few columns of the details column in decision 4

Ids are UUIDs, unique across tables, so a join on the id alone finds the right table, and no SQL branches on the kind. The pure `changeView(row, viewerId)` in `view.ts` turns a row into what the UI shows: the kind's text key, *Sinä* or the name, the details, and the link target or none.

`covered(propertyId)` is its own one-line read; the details page runs it and `latest(…, { limit: 5 })` beside its other reads, two more queries. The history page (`getChangeHistory({ propertyId, before? })`) checks access and coverage, then reads 51 rows to know whether more exist.

### 6. Texts

Each kind has a message `change_<event with the dot as underscore>` (`change_transaction_created`: *Kirjaus lisätty*), written as a noun and a past participle, so the person stands apart from it (*Jussi* · *15.1.2027 klo 14.30*) and Finnish needs no verb form per person (*Sinä lisäsit* / *Jussi lisäsi*). `changeText(kind)` is a `Record<ChangeKind, () => string>` of static message calls (ESLint forbids dynamic message keys), so a missing text is a type error. Finnish first, then Swedish and English with the `translate` skill.

The time is formatted by a new `formatDayTime(instant)` in `lib/format.ts` (the day as `formatDay`, then the time in `Europe/Helsinki`: `15.1.2027 klo 14.30` in Finnish).

### 7. The test that nothing is left out

`findLogCalls` in `scripts/docs/logs.ts` learns two things, which also fixes the log events page:
- a call `recordChange(deps, '<event>', { … })` is an `info` call of `<event>` with the third argument's fields
- a first argument `cond ? '<a>' : '<b>'` gives two calls

`src/features/change-history/recorded.test.ts` (unit) runs it over `src/features/**` and checks:
- every `info` event is in `CHANGE_KINDS` or `NOT_RECORDED`, and not in both
- every kind in `CHANGE_KINDS` is logged through `recordChange`, and never through a plain `log.info`
- every kind in `NOT_RECORDED` is still logged somewhere (a stale entry fails)

This is the scenario "Every flat change is recorded". The Workers tests of each feature keep asserting their log lines; one Workers test per feature checks that its first change records a row, rather than one per kind.

### 8. The UI

- `features/change-history/ChangeList.tsx`: the rows, each a list item with the kind's text and the details on the first line, the person and the time on the second, a link when there is a target.
- `LatestChanges.tsx`: the section on the details page below *Dokumentit*, as a card in the style of the documents section, with *Näytä kaikki*; or `ChangeHistoryPlusCard.tsx`, the card with `PlusLine` when the flat isn't covered.
- The page `/properties/$propertyId/changes` (`ChangeHistoryPage.tsx`, `<Page width="page">`), a back link to the details page and *Näytä lisää* loading the next 50 on the client.
- `FlatDetails` gains `changes: { covered: boolean; latest: ChangeView[] }`.

### 9. Retention, deletion and export

- `cleanupStatements` gets a fifth delete, `created_at < now − 90 days` (`CHANGE_HISTORY_DAYS = 90`), and `CleanupCounts` a `changes` count, logged in `privacy.expired_data_deleted`.
- Flat deletion: the cascade. Account deletion: nothing to do; the rows keep the anonymised `user` id and `personName()` reads it as *Poistettu käyttäjä*.
- The data export: `changeRepository.forExport(userId)` (the user's own rows with the flat's address, flats without access included, as the rows are theirs) as `muutokset.csv` (time in Finland, address, the kind's text in the user's locale).

### 10. Privacy

The notice in three languages and `docs/privacy/record-of-processing.md` gain the change history: who made which kind of change in a flat and when, its purpose (co-owners following each other's changes), the legal basis (the contract, as a Plus feature), who sees it (everyone with access to the flat), 90 days. `PRIVACY_DATE` changes. `TERMS_VERSION` doesn't: no new recipient, and the data stays in the existing processor's database.

## Risks / Trade-offs

- **A missed call site** → the source test of decision 7 fails on any `info` event in `features/` that is neither recorded nor listed. A change that logs nothing at all isn't caught, but that already breaks the logging rule.
- **Kind names are now stored data**: renaming a log event would orphan old rows' texts. → `CHANGE_KINDS` is the contract; a rename keeps the old kind's text until 90 days have passed. Noted in `kinds.ts`.
- **One more D1 write per change** → within the Free plan (100,000 writes a day) and the 50-queries-an-invocation limit: one statement on top of what each save already runs (not measured per save; the implementation checks the heaviest, a tenancy ending with its stayInside guards).
- **`INSERT … SELECT` through Drizzle**: if its typing fights the literal values, the fallback is a `sql` template in the repository; standard SQL, no SQLite function.
- **Rows on flats whose Plus ended** stay up to 90 days, hidden. They are named in the privacy notice as kept 90 days; deleting them early would lose them for a lapsed payment.
- **A member removed from the flat** stays in its history by name; the remaining people saw those changes being made anyway.
