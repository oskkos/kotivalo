## Context

The decisions are in #89 and #184: Plus is per user and covers the flats its holder owns, the free tier records on one flat, and the storage quota is 100 MB free and 5 GB with Plus. Over the limit, flats become read-only and nothing is deleted. The user decided three more points for this proposal:
- the active flat can't be switched once chosen
- ownership changes and sharing stay allowed on a read-only flat
- the terms of use change here (`TERMS_VERSION` 2) and again in #185

What exists today:
- **Owner checks:** every write checks that the actor owns the flat inside its own SQL statement. Each of seven repositories has its own copy, `isOwner(actorId, propertyId)`: transactions, documents, rent payments, deposits, tenancies, recurring amounts and usage charges. Ownership and sharing have their own copies as well.
- **Pre-checks:** each feature's server logic first runs `roleCheck()` through `sharing.roleOf()`, so a refusal has the right reason.
- **Roles:** they follow the current shares. `owner` means a share above 0 % in the current period (ownership spec, "Roles follow the current shares").
- **Pages:** each view returns `role`, and pages show owner actions by `role === 'owner'`, in about a dozen components.
- **Storage:** `src/server/db/storage-usage.ts` sums the sizes a user uploaded, as a SQL condition inside the write (`fitsStorageQuota`) and as a read (`storageUsage`). `server/files/quota.ts` holds `STORAGE_QUOTA` (500 MB, 1,000 files).

## Goals / Non-Goals

**Goals:**
- One rule for "may this user record on this flat", enforced inside every recording write, so no write can forget it.
- The same rule visible in the UI without a second source of truth drifting from it.
- Plus that can be granted by hand now and set by Stripe webhooks in #185 without changing the rule.
- Existing tests keep passing, and every commit stays green.

**Non-Goals:**
- Buying, renewing or cancelling Plus, receipts and the terms of sale (#185).
- Reminders (#84), which become Plus features later.
- Notifying co-owners when coverage changes. The flats list shows the new state on the next visit.
- Putting the Plus status in the data export. It is service state, not data the user provided. #185 can add the subscription and its receipts.
- Preventing every way around the limit. Archive and restore can still juggle two flats, with friction.

## Decisions

### 1. Plus is a row: `plus_subscriptions`

A user has Plus when they have a row in `plus_subscriptions`:

| Column | Type |
| --- | --- |
| `user_id` | primary key, references `user`, `ON DELETE CASCADE` |
| `source` | text enum `manual` |
| `granted_at` | `instant()` |

There is no end time. A manual grant ends by deleting the row, and #185's webhooks insert and delete rows, or add a status the guard reads in one place.

- Alternative: a column on `user`. Rejected: the Stripe ids would join it later, and anonymisation would have to clear each one.
- Alternative: an `ends_at` instant. Rejected: every guard would need the current time. Stripe ends subscriptions with an event, so time-based expiry isn't needed.

Account deletion keeps the `user` row, so the cascade never fires. `anonymiseStatements` deletes the user's Plus row explicitly.

### 2. Owning means the `owner` role

- **Coverage:** a flat is covered when some user with Plus has an `owner` row for it in `property_access`.
- **Counting:** a user's counted flats are their `owner` rows that aren't archived and whose flat isn't covered.

Using the role reuses "Roles follow the current shares". The alternative, ownership periods by today's date, would repeat the role logic and need a date in every guard.

### 3. The active flat: `property_access.kept_active_at`

`kept_active_at` is a nullable `instant()` on the user's own access row. It is set when the user:
- adds the flat (always, also with Plus)
- restores it (only when the restore is allowed)
- chooses it, which also clears it on the user's other rows

The rule for a user without Plus, with limit L = 1:

- `counted` = owner rows, not archived, not covered
- `keptCounted` = the counted rows with `kept_active_at` set
- the user may record on flat F when any of these holds:
  - F is covered
  - F is counted and `count(counted) ≤ L`
  - F is counted, F's row is kept, and `1 ≤ count(keptCounted) ≤ L`
- the user must choose when `count(counted) > L` and (`count(keptCounted) = 0` or `count(keptCounted) > L`)
- a user with Plus may record on every flat they own

Choosing is allowed only while the user must choose, and only for a counted flat. That makes "no switching" a property of the rule, not an extra timestamp. The choice opens again by itself when the kept flat stops counting.

The migration sets `kept_active_at = created_at` on every current `owner` row:
- A user with one flat keeps it active, even after someone gives them a share in a second flat.
- A user with several flats has more kept rows than the limit, so they choose. This is "the same rule for everyone" from #184.

Alternatives considered:
- **A default ranking** (the most recently added flat stays active, the choice overrides it). Rejected: #184 says the user picks. A default that keeps one flat writable after Plus ends hides the choice, and restoring an old flat could quietly displace the current one.
- **Free switching, or once in 30 days.** The user chose no switching.
- **Stored read-only flags** recomputed on each event. Rejected: another owner's ownership change, Plus ending and archiving all change a user's state. Every one of those writes would need to recompute every affected user's flags, and one missed trigger leaves the flags wrong.

### 4. One SQL guard, one pure twin, one table of cases

`src/server/db/plan.ts` builds the rule as Drizzle conditions. It is plain SQL with `EXISTS`, `COUNT` and `CASE`, portable like `periods.ts` and `storage-usage.ts`:

- `hasPlus(db, userId)`
- `covered(db, propertyId)`: a Plus holder with an `owner` row
- `mayRecord(db, actorId, propertyId)`: the actor's `owner` row, and the rule in decision 3
- `FREE_FLAT_LIMIT` comes from `features/plus/limits.ts`, a plain constant both sides import

`mayRecord` replaces `isOwner` in the seven recording repositories, inside the same statements, so a write can't skip it and parallel writes can't race past it.

Some guards stay unchanged, because those actions stay allowed on a read-only flat:
- ownership's and sharing's own owner checks
- the properties repository's guards (edit, archive, delete)

The pages need the rule too: per flat whether the user can record, plus the user's whole state (must choose, counted against the limit, chips).
- `planRepository(db).standing(userId)` reads the user's access rows with `role`, `archived`, `covered` and `kept`, plus `hasPlus`. It costs a fixed two queries.
- The pure `planStanding(input)` in `features/plus/standing.ts` derives `{ flats: Map<id, 'plus' | 'covered' | 'active' | 'readOnly' | 'member' | 'archivedReadOnly'>, mustChoose, counted, limit }`.
- `planRepository.canRecord(userId, propertyId)` selects `mayRecord` itself as a boolean, for the single-flat views.

The rule then exists twice: in SQL for writes and `canRecord`, and in TS for list-level presentation. To keep them equal, `features/plus/standing.cases.ts` holds one table of cases (Plus, coverage, archived, kept, counts, members). The Vitest of `planStanding()` and the Workers test of `mayRecord()` both run every case.

- Alternative: a TypeScript pre-check only, before each write. Rejected: about 40 write functions would each need the call, and a forgotten one is silent.
- Alternative: SQL only, with the pages deriving everything from per-flat columns. Rejected: the derivation is the rule restated, and then untested.

### 5. Refusal reasons: each feature's `roleCheck`

The SQL guard alone would make a read-only refusal look like "not found". Each recording feature already runs a pre-check, `roleCheck()`. It now calls a shared `recordingCheck(deps, propertyId)` from `features/plus/recording.server.ts`, which returns:
- `property_not_found` without access
- `sharing_owner_only` for a member
- `flat_read_only` for an owner who can't record
- nothing otherwise

The `flat_read_only` refusal is logged as `plus.read_only_refused` (warn, `{ propertyId }`).

The pre-check and the write are separate statements. If Plus ends between them, the write refuses and the feature's usual not-found path answers. This is rare and harmless.

### 6. Storage quota follows coverage

A file belongs to a flat: a receipt through its entry, a document directly. A user's usage is the total size of two sets of files, without counting a file twice:
- every file on the flats their Plus covers, when they have Plus
- the files they uploaded to flats that no Plus covers

An upload to flat F is checked against:
- each Plus holder covering F, at 5 GiB, when F is covered
- the uploader, at their own limit, otherwise

The condition goes inside the write, as now, with `propertyId` added to `fitsStorageQuota`. The TS pre-check calls the same SQL as a read, `quotaAllows(db, uploaderId, propertyId, size, replacing)`, instead of `fitsQuota()`. With two Plus holders, the file counts toward both: the simplest correct SQL. A double count against 5 GB each is harmless and rare.

- The limits are `FREE_STORAGE_BYTES = 100 MiB` and `PLUS_STORAGE_BYTES = 5 GiB` in `server/files/quota.ts`. `STORAGE_QUOTA.files` goes away.
- `reason_storage_quota_full` loses its numbers, because the limit now depends on whose quota is full. The account card shows the numbers.
- `formatFileSize` gains gigabytes from 1 GiB, so "5 Gt".
- The documents page's usage line moves to the account card.

### 7. Pages read `canRecord`

- Views that today return `role` also return `canRecord`, from `planRepository.canRecord()`. Pages swap `role === 'owner'` for `canRecord` where it gates a recording action, and keep `role` where it gates ownership, sharing, deletion or members' notes.
- `flatActions()` takes `canRecord`, so the menu and the wide-screen panel follow.
- The flats list and the new entry form use `planStanding()`.

New components in `features/plus/`:
- `ReadOnlyBand.tsx` (the details band)
- `ChooseActiveFlatDialog.tsx` (opened from the flats list card and the band, like `ArchiveDialog`)
- `ChooseActiveFlatCard.tsx`
- `PlusCard.tsx` (the account card, plum, as the canvas's `Tili` sketch)
- `FreeLimitNotice.tsx` (the new flat page)

Chips use the existing `Chip` styles: _Vain luku_ like the late chip's outline, _Plus_ with `accent`.

New reasons, as alert reasons in `src/lib/reasons.ts` with messages in three languages:
- `free_flat_limit`
- `flat_read_only`
- `active_flat_choice_closed`

### 8. Server functions and logging

`features/plus/functions.ts`:
- `chooseActiveFlat({ propertyId })`: one `atomically()` batch that sets the chosen row and clears the user's others. Its guard checks, in the statement, that the user must choose and the flat counts. Logs `plus.active_flat_chosen` (info, `{ propertyId }`), or `plus.choice_refused` (warn) with `active_flat_choice_closed`.
- `getPlanStatus()`: for the account card, the plan, the counted flats against the limit, and the bytes used against the limit.

Adding a flat (`createProperty`) and restoring (`restoreProperty`) check the free limit:
- Refused with `free_flat_limit` and logged as `property.free_limit_reached` (warn).
- The limit is checked again inside the insert or update with the same `plan.ts` condition, so two parallel adds can't both pass.
- Both set `kept_active_at`.

The new flat route's loader reads the standing, so the page shows the notice instead of the form.

### 9. Granting Plus by hand, and in tests

- **Production:** a README section, "Granting Plus by hand", with the `wrangler d1 execute kotivalo --env production --remote` command. It inserts a row selected by email address, and a second command deletes it. The SQL lives only in the README, not in app code.
- **Browser tests:** the test hook `POST /api/test/plus` with `{ email, plus }`, in `platform/test-inbox.server.ts` beside `testTermsVersionResponse`. It answers 404 unless `EMAIL_TRANSPORT` is `capture`.
- **e2e helper:** `setPlus(request, email, plus = true)` in `e2e/support/plus.ts`.
- **Workers helper:** `grantPlus(db, userId)` in `src/test/`.

### 10. Tests that own several flats

Once the limit and the guard are on, a test where one user adds two flats, or records on a second one, breaks. Each commit that turns on part of the rule gives Plus to the tests it breaks:
- e2e: `setPlus` after `signIn`
- Workers: `grantPlus`

Tests about one flat stay on the free tier. The guide's demo setup grants Plus to both demo accounts, which hold several flats. The Plus chip shows only to users without Plus, so the guide's flats list shots don't change.

### 11. Terms, privacy, docs

- **Terms of use:** fi, sv and en get the free tier's limits and the read-only rule. `TERMS_VERSION` becomes 2 and `TERMS_DATE` the deploy date.
- **Privacy notice:** gets the Plus status and the active flat. `PRIVACY_DATE` changes, and `docs/privacy/record-of-processing.md` gets the two new data items. No new subprocessor.
- **CONCEPT.md:** §1 or a new §4.6 states the plans, §5.2 lists `plus_subscriptions` and `kept_active_at`, and §6's open question about Plus is closed.
- **CLAUDE.md:** the current state, the test hook and the helpers.
- **README:** the manual grant.

## Risks / Trade-offs

- [The SQL guard and `planStanding()` drift apart] → One table of cases run by both. A new state goes into the table first.
- [Every recording write gets heavier] → A few index lookups: `property_access` by user (indexed), `plus_subscriptions` by primary key. Users have 1–10 flats, so the counts are tiny. No measurable D1 cost.
- [A page opened before Plus ended shows actions that are now refused] → The `flat_read_only` alert explains it, and the next load hides the actions.
- [Juggling two free flats with archive and restore] → Accepted. Each switch takes two deliberate steps, and the limit is about value, not security.
- [A user with several flats at go-live finds them all read-only] → Intended (#184). The flats list's card asks for the choice at once. The operator grants their own account Plus right after the deploy.
- [Many existing tests break when the rule turns on] → Each turning-on commit fixes the tests it breaks, with the helpers that land first. The full suites run before the review.
- [Two Plus holders' quotas both count a shared flat's files] → Accepted. 5 GB each, and rare.
- [The terms bump twice in a few weeks] → Accepted (the user's decision): the limits apply from this deploy. Before go-live, few users exist.
- [`TERMS_VERSION` 2 invalidates the guide's demo sessions] → The capture runs with a fresh `GUIDE_DEMO_TAG` (memory: guide capture gotchas).

## Migration Plan

1. The migration adds `plus_subscriptions` and `property_access.kept_active_at`, then runs `UPDATE property_access SET kept_active_at = created_at WHERE role = 'owner'`. It is a custom statement appended to the generated migration before it is committed. The change is additive, so the previous Worker keeps working during the deploy window.
2. Deploy. Users with several flats see the choice card, and every user accepts terms version 2.
3. The operator grants Plus by hand to the accounts that should have it (README).
4. Rollback: redeploy the previous commit. The table and column stay unused, and a later migration can drop them.

## Open Questions

- The Finnish UI words for the free tier (_ilmaisversio_), read-only (_vain luku_) and the active flat (_aktiivinen asunto_) go into the term bank with the `translate` skill. The term critic may propose better Swedish and English words; the spec's Finnish names stay.
