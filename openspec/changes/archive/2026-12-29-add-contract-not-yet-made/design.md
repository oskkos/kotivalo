## Context

`tenancies.contract_made` is `isoDate(...).notNull()` (`server/db/schema.ts`). It decides the landlord's notice period (`noticePeriodMonths` in `features/tenancies/notice.ts`, `LANDLORD_RULE_CHANGE` `2026-10-01`). `validateTenancyDates` (`rules.ts`) refuses a date in the future. The new tenant form (`TenancyForm.tsx`) fills *Sopimus tehty* from the start until the user edits it (`madeEditedRef`). Since #364 it can attach the signed lease, dated on the contract made date, with two calls from the browser: `createTenancy`, then `addDocument`.

Today the date is read in these places:
- the Tenancy page's rows (`TenancyCards.tsx`)
- the ending form's landlord hint (`ending.tsx`)
- the lease's date on the form
- the data export (`export.server.ts`, `export-files.ts`)
- the repository's insert-select in `createWithRent`

Rent, payments, reminders, rent invoices and the year summary don't read it.

Migrations run before the new code is live, and the smoke test may roll the code back, so a migration must keep the previous version working (CLAUDE.md, "Git and CI"). `scripts/migrations/breaking.test.ts` refuses a table rebuild.

## Goals / Non-Goals

**Goals:**
- Store a tenancy whose contract isn't made yet, with no false date shown anywhere.
- One place that says whether a contract is made, so that no reader can forget the state.
- A migration that only adds, with a safe rollback.

**Non-Goals:**
- Several draft tenancies for one flat: tenancies still can't overlap.
- Electronic signing (#363) and the lease as a PDF (#341).
- A reminder by email or push for a contract not made: the attention card is enough for now.
- Making `contract_made` nullable later. It may be done in a deploy of its own, but nothing here needs it.

## Decisions

### 1. A new column `contract_pending`; `contract_made` keeps a value while pending

`tenancies.contract_pending`: `integer('contract_pending', { mode: 'boolean' }).notNull().default(false)`. The migration is one `ALTER TABLE … ADD`, so every existing row is made ("Existing tenancies have their contract made").

While a contract is pending, `contract_made` still holds a date: the day in Finland when the state was stored. No one is shown it.
- **The new code** never reads it: the repository returns `contractMade: null` for a pending row (decision 2).
- **The previous version after a rollback** reads it as the contract made date. It shows a date that isn't true, but one that is valid:
  - It is never in the future, so the old correction form doesn't refuse it.
  - It is after `2026-10-01`, so the old code gives the same notice period as the new one.
- **Rolled forward again,** the flag still says pending. A correction saved under the old code in between keeps the flag too, so the state comes back as not made. That is the safer error: the attention item and the chip show it again.

Marking made sets the given date and `contract_pending = 0` in one guarded `UPDATE`. Correcting to *Ei vielä* sets the flag and today's date.

- **Alternative: make `contract_made` nullable.** SQLite can't drop a `NOT NULL` without rebuilding the table (`__new_tenancies`), which `breaking.test.ts` refuses. After a rollback, the previous version would also meet a null it can't handle: `formatDate(null)` on the Tenancy page and a `null < '2026-10-01'` comparison in the notice period. The issue already chose against this.
- **Alternative: a text column `contract_state` (`made` / `pending`).** It works the same way. A boolean is enough for two states, and #363 will add its own signing states if it needs them.

### 2. `contractMade: IsoDate | null` in the domain; `null` means not made

The repository maps `(contract_made, contract_pending)` to one field, `contractMade: IsoDate | null`, in `Tenancy`, `NoticeTenancy`, the rules' input and the export's data.
- TypeScript then lists every reader that has to decide what a contract not made means. The flag and the placeholder date stay in the repository.
- `noticePeriodMonths`: `older = contractMade !== null && contractMade < LANDLORD_RULE_CHANGE`.
- `validateTenancyDates`: the future check applies only to a date. There is no new rule for the start.
- `hintFor('landlord', …)`: a contract not made gets its own message, `tenancy_end_hint_landlord_not_made`, which names the rule for contracts made from `1.10.2026` instead of a date.
- The Tenancy page's row reads `tenancy_contract_not_made_value` *Ei vielä*. The export writes an empty cell.

### 3. The input: a state and a date

`tenancyFields` gets `contractState: z.enum(['made', 'not_made'])`, named after the code term `contractMade`. Its transform gives `contractMade: null` for `not_made`, and ignores any date sent with it. For `made`, it parses the date with `typedDate`, whose reasons stay as they are. `createTenancyInput` and `updateTenancyInput` both build on `tenancyFields`, so both server functions get the state with no other change. The repository's insert-select and update write the flag and the date (decision 1).

### 4. The form: a choice that follows the start until chosen

`TenancyForm.tsx` gets a `ChoiceField` *Onko sopimus tehty?* with *Ei vielä* and *On tehty*, above *Sopimus tehty*.
- **Defaults, adding:** `stateEditedRef` works as `madeEditedRef` does. Until the user picks, changes *Sopimus tehty* or chooses a lease, the start's listener sets the choice to `not_made` for a start after `props.today` and `made` otherwise. Before any start is entered, it is `made`.
- **Defaults, correcting:** the choice shows the tenancy's own state, and `stateEditedRef` starts as `true`.
- **With *Ei vielä*:**
  - *Sopimus tehty* and its hint are not rendered, and the value typed there is kept for a switch back.
  - The *Vuokrasopimus* section isn't rendered. On save the lease is sent only when the state is `made`, so a file chosen before switching isn't stored.
- **The ending section** (a start before today) builds its `entered` tenancy with `contractMade: null` under *Ei vielä*, so its hint follows decision 2.

`e2e/support/tenancies.ts` `addTenant` selects *On tehty* before filling `contractMade` when one is given; without one it leaves the default.

### 5. Marking made: a server function, a dialog, and the lease as on the form

**The server function:** `markContractMade` (POST, `{ propertyId, tenancyId, contractMade }`) in `functions.ts`. It calls `markContractMade(deps, …)` in `tenancies.server.ts` behind `recordOnFlat`, with the same recording check as `updateTenancy`.
- It refuses a date in the future (`tenancy_contract_made_in_future`).
- It runs one guarded statement from the repository: `UPDATE tenancies SET contract_made = ?, contract_pending = 0, updated_at = ? WHERE id = ? AND property_id = ? AND contract_pending = 1 RETURNING id`.
- A miss is explained by reading the tenancy: none is `tenancy_not_found`, a made one is `tenancy_contract_already_made`, a new `AlertReason`.
- Then `recordChange(deps, 'tenancy.contract_made', { subjectId, propertyId, tenancyId })`, which also logs it at `info`. It is a single statement, so `atomically()` isn't needed.

**The dialog:** `ContractMadeDialog.tsx` follows `OccupantsDialog`: an MUI `Dialog` at the form width, with TanStack Form. It holds:
- *Sopimus tehty*, today by default, typed as other dates
- the `documents_lease_warning` alert and `FileField` with the document form's texts
- *Merkitse tehdyksi* and *Peru*

On submit, as on the new tenant form (#364, decisions 2 and 4):
1. `prepareUpload()` runs first. An `ImageProblem` shows its reason under the file and sends nothing.
2. Then `markContractMade`. A field reason is shown under the date, an alert reason in the dialog.
3. Then, with a file, `addDocument` with the kind `lease`, the tenancy's id, `leaseName(tenantName)` and the marked date.

`storeLease` moves from `TenancyForm.tsx` into a shared helper in `features/tenancies/lease.ts`, so the form and the dialog send the same document.

**A lease that isn't stored:** the dialog still closes and the router is invalidated. The page holds the reason in its own state, cleared on the next save and gone on reload, and shows `LeaseNotSavedAlert` at its top. The alert keeps its title and gets a variant text for a marked contract (`tenancy_contract_marked_lease_not_saved`). No history state is needed, as the page doesn't change.

**Where the button sits:** `useTenancyActions` gets a `contractMade` action, the button and its dialog. `TenancyCards`' current-tenancy card renders it under the rows, so the Tenancy page and the page of another tenancy both get it. Members don't get the actions, as today.

### 6. Showing a contract not made

- **The tenancy card:** a second chip *Sopimus tekemättä* (`tenancy_contract_not_made`) beside the status chip.
  - Its tint is an existing one whose text pair `theme.test.ts` already checks, not the late-rent tint, as nothing is overdue yet.
  - The row *Sopimus tehty* reads *Ei vielä*.
- **The other tenancies' rows:** the same chip after the status.
- **The flats list:** `CardTenancyStatus` gets `contractPending: boolean` from the tenancy the card names in `listTenancyStatuses`: `status.tenancy` for let and notice given, `status.next` for vacant. `FlatStatusChip` renders the chip beside the status. A let flat's next tenancy isn't named on the card today, so its state isn't either (scenario "A next tenancy's contract not made isn't on a let flat's card"). The Tenancy page shows it.

### 7. The attention item

`items.ts` gets the kind `contract_not_made`, after `tenancy_ending` in `ATTENTION_KINDS`, with `tenancyId`, `tenantName` and `start`.
- **The rule, pure:** `contractMade === null && validFrom < today && (validTo === null || today <= validTo)`.
- **Order:** `dateOf` gives `start`.
- `AttentionTenancy` gets `contractMade` from the query the list already makes. The labels go in `labels.ts`, and the link goes to the Tenancy page: a running tenancy is always the current one.
- Grouping and counting need no change.

### 8. The change history

- The kind `tenancy.contract_made` goes into the kinds the history reads, as *Sopimus merkitty tehdyksi*, with the tenancy as its record: the tenant's name, opening the tenancy's page as the other tenancy kinds do.
- The data export's `muutokset.csv` gets its text from the same label.
- `recorded.test.ts` sees the new `recordChange` call. A correction to or from *Ei vielä* stays `tenancy.corrected`.

## Risks / Trade-offs

- **[A placeholder date in a column named `contract_made`]** → Only the repository reads the column (decision 2), a comment in `schema.ts` explains it, and a repository test checks that a pending row reads as `null`. The data export reads through the repository, so it writes no placeholder.
- **[Existing e2e tests and guide captures add tenants with a start in the future and rely on *Sopimus tehty* following the start]** → `addTenant` chooses *On tehty* when given a date (decision 4). The other tests with a future start and no date now get *Ei vielä*. Their assertions are read during implementation, and a test that checks the contract made row is changed or given a date.
- **[A rollback shows the placeholder as a real date]** → It lasts until the next deploy, and the notice period is still right (decision 1). Rollbacks happen only when the new version answers with errors.
- **[The correction form as the way to undo a mark is less direct than an undo button]** → It corrects a stored record, which is what *Muokkaa* means (CLAUDE.md, "Wording and placement"). Open question 2 asks whether a direct undo is wanted.
- **[The new tenant form gets longer]** → The choice replaces nothing, but *Ei vielä* hides the date, its hint and the lease section, so a coming tenancy's form gets shorter.

## Migration Plan

1. `pnpm db:generate` after adding the column: one `ALTER TABLE tenancies ADD contract_pending integer DEFAULT false NOT NULL`. `breaking.test.ts` passes, since nothing is dropped, renamed or rebuilt.
2. CI's deploy applies it before the new code. The previous version ignores the column.
3. **Rollback:** the column stays, and the old code reads the placeholder date of the few pending rows as made (decision 1). Nothing needs to be undone by hand.

## Open Questions

1. **The Finnish wording:**
   - the chip and the attention item *Sopimus tekemättä*
   - the choice *Onko sopimus tehty?* with *Ei vielä* / *On tehty*
   - the button and the dialog *Merkitse sopimus tehdyksi*
   - the change *Sopimus merkitty tehdyksi*

   The issue asked for "made" rather than "signed". Swedish and English come from the `translate` skill.
2. **Undoing a mark:** through the correction form, as proposed, or also a direct *Peru merkintä* on the tenancy card after marking?
3. **When the attention item starts:** the issue says "after the start day", read here as from the day after the start. Should the start day itself count?
