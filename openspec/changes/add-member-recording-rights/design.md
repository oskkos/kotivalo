## Context

Whether a user may record on a flat is decided in two places that run the same rule:

- `mayRecord` (`src/server/db/plan.ts`), the SQL condition inside every recording write (through `recordingGuard()`), and `recordingCheck` (`features/plus/recording.server.ts`), which runs before the write to give the reason;
- the pure `planStanding()` (`features/plus/standing.ts`), which gives the pages each flat's standing and `canRecord`.

Both test against one table, `standing.cases.ts`. Both require `role = 'owner'` today: a member's standing is `'member'`, and `recordingCheck` refuses with `sharing_owner_only`. Roles follow the shares: `setRoles()` in `ownership.repository.server.ts` sets `owner` for everyone with a current share above 0 % and `member` for everyone else with access, after every ownership change, undo and correction.

The pages check `view.role === 'owner' && view.canRecord` in about ten places, show members a note per page (`*_member_note`), and the flats list's `PlanChip` shows *Vain luku* only for the standing `'readOnly'`. Editing a flat's details is open to everyone with access already ("Editing a flat").

The decisions on #218 (2026-12-12) are in the proposal; this document is how.

## Goals / Non-Goals

**Goals:**
- A member with recording rights records exactly what an owner records, under the owners' plan, with one rule in SQL and one in TypeScript, still tested against one table.
- The right can't outlive the member's access or survive an owner becoming a member.
- Every flat the user can't record on looks read-only, with the reason on the details page.

**Non-Goals:**
- Rights per kind of data (e.g. entries but not rent payments). One switch.
- A member's form 7H figures, a member's own storage quota rules, or Plus pricing (#89).
- Granting rights in the invitation. The switch is on the Sharing page after the member has joined.

## Decisions

### 1. A nullable instant on `property_access`, not a third role

`property_access.recording_granted_at` (`instant()`, null without the right). Who granted it is in the change history, not in a column.

- *A role `recorder`*: rejected. Roles are derived from shares by `setRoles()`, and `role = 'owner'` means "has a share above 0 %" in the plan rule, the storage quota, coverage, reminders and the year summary. A third role would have to be excluded from each of them and survive `setRoles()`, which rewrites roles from shares.
- *A table of grants*: rejected. The right is one flag per access row, its life is the access row's, and a separate table would need its own cascade and cleanup when access ends. On the access row it goes away with the row (removal, leaving, account deletion, flat deletion) for free.

**Invariant:** `recording_granted_at` is set only on a row whose role is `member`. The grant statement sets it only `WHERE role = 'member'`, and `setRoles()` clears it on both updates (to owner and to member).

### 2. `setRoles()` clears the right only where the role changes

`setRoles()` updates every non-owner row to `member` today, including rows that already are members. Clearing the right in that statement would wipe every member's right on each ownership change between two owners. So:

- the update to `owner` also sets `recording_granted_at = null` (an owner doesn't carry the flag);
- the update to `member` is limited to rows whose role is `owner` now (`AND role = 'owner'`) and sets `recording_granted_at = null` too. Rows that already are members are not touched, so their right stays.

This is how "a former owner doesn't keep the right" and "an undone share ends the right" hold: in both the user's row goes owner → member through this one statement.

### 3. The plan rule: a member branch that asks whether some owner may record

```
mayRecord(A, F) =
     ownerMayRecord(A, F)                                  -- today's rule
  OR ( A's row for F: role = 'member', recording_granted_at not null
       AND EXISTS owner O of F: ownerMayRecord(O, F) )
```

Today's body of `mayRecord` becomes `ownerMayRecord(db, actorId, propertyId)` unchanged; `mayRecord` adds the member branch. The owner subquery runs `ownerMayRecord` correlated to each owner row, with aliases of its own (`member_owner_access`, …) so the nested `countedFlats` subqueries never bind to the outer ones. The member's Plus and the member's archiving don't appear in the branch: Plus covers only owned flats, and a member's flat never counts toward the member's limit. A covered flat is recordable through `covered()` inside `ownerMayRecord` of its Plus-holding owner.

A flat has 1–3 owners, so the extra correlated subqueries are a handful per write; the counted-flats subqueries read `property_access` by its user index, as today.

### 4. `planStanding()` gets the owners' answer as an input

The pure function can't see other users' flats, so the plan repository computes, for each flat the user is a member of with the right, whether some owner may record (the same `EXISTS owner O: ownerMayRecord(O, F)` as a selected column, one query for all of the user's flats, as `standing()` reads today). `StandingFlat` gains:

- `recording: boolean`: the user's row has the right (false for owners);
- `ownersRecord: boolean`: some owner may record (only read for a member with the right).

`FlatStanding` gains `'recorder'` (a member with the right who may record) and `'recorderReadOnly'` (with the right, but no owner may record); `'member'` stays for a member without the right. `canRecordIn()` adds `'recorder'`. Counting (`counted`, `mustChoose`) is unchanged: only owner rows count.

`standing.cases.ts` gets member cases. The SQL side of the table test builds the case's flats for the case's user as today, and for a member flat also an owner user whose state gives `ownersRecord`: an owner with Plus (covered), an owner without Plus whose only flat it is (active), or an owner without Plus with two counted flats and none kept (read-only).

### 5. `recordingCheck` gives the reason from the right

`recordingAccess()` returns `{ role, recording, canRecord }`. `recordingCheck` refuses with `sharing_owner_only` for a member without the right, with `flat_read_only` for anyone else who can't record (logging `plus.read_only_refused` as today), and passes otherwise. Owner-only actions (ownership, invitations, removal, deletion, granting) keep their own role checks, which look at `role` only, so a member with the right stays refused there with no change.

### 6. Pages decide by standing, not by role

Each view that carries `role` and `canRecord` also carries `recording: boolean` (the member's right, from `recordingAccess()`); with `role` and `canRecord` it tells a member without the right (`role` member, no `recording`), a member with the right whose owners can't record (`recording`, not `canRecord`) and a read-only owner apart, so no view needs a second plan query. The details page already has `plan.standing`. Pages:

- show recording actions when `canRecord` (instead of `role === 'owner' && canRecord`);
- in place of a missing add button show: the read-only line for `'readOnly'`, `'archivedReadOnly'` and `'recorderReadOnly'`, and one shared note for `'member'` ("you can't record on this flat; an owner can give you recording rights"), replacing the per-page `*_member_note` messages (`ownership_member_note` on the Sharing page stays, since those actions stay owner-only);
- keep `role` for the owner-only actions (Sharing page, ownership, delete, the flat actions menu's owner items).

`flatActions()` (`flat-actions.ts`) already takes the details view; its recording items follow `canRecord`.

The bottom bar's new entry form lists the flats whose standing allows recording and which the user hasn't archived, instead of owned flats; its "only shared flats" explanation is shown when the user has flats but every one is `'member'`; when one is `'recorderReadOnly'`, the page shows the band's *Vain luku* title and its `owners` text instead, since that member has the right and the owners' plan is what blocks them.

### 7. The chip and the band by standing

`PlanChip` shows *Vain luku* for `'readOnly'`, `'member'` and `'recorderReadOnly'`, and *Plus* for `'covered'` as today, plus for a member with the right on a covered flat (`'recorder'` with `covered`) when the user has no Plus. One chip at most, *Vain luku* first. The archived section passes no standing, as today.

`ReadOnlyBand` takes the reason: `plan` (today's text and the choice), `noRight` (an owner can give recording rights on the Ownership and sharing page; no Plus line, since the member's Plus wouldn't help), `owners` (the flat is read-only for its owners on the free tier; no Plus line, for the same reason).

### 8. Granting and revoking

`sharingRepository.setRecording(actorId, propertyId, memberId, granted, now)`: one `UPDATE property_access SET recording_granted_at = <now | null> WHERE property_id = ? AND user_id = <member> AND role = 'member' AND <actor is an owner of the flat>`, read by `.returning()` whether it applied. Before it, the server function tells the refusals apart with reads it already has: `roleOf(actor)` (`sharing_owner_only`) and the member's row (`recording_rights_member_only` when it is missing or an owner). A grant to a member who already has it, or a revoke of one who hasn't, succeeds without a change and logs nothing.

Logged and recorded with `recordChange()` as `sharing.recording_granted` / `sharing.recording_revoked`, with `subjectId` the member's user id; both join `CHANGE_KINDS` with `change_<kind>` messages, and `changeLink()` opens the Ownership and sharing page as for the other member changes.

The Sharing page's `listPeople()` returns `recording` per person; owners see a switch (`Switch` with the member's name in its label, 44 px touch target) on each member's row, everyone sees *Jäsen · saa kirjata*.

### 9. Reminders, export, terms

- `reminderRepository.recipients()` selects rows with `role = 'owner' OR recording_granted_at IS NOT NULL`, and returns `recording`; `due.ts` treats a recipient with the right as an owner for the rent late, tenancy ending and deposit return reminders. The tax season reminder keeps looking at owners' shares (a member has no form 7H figures).
- The export's access rows carry the right, and the role column reads *Jäsen, saa kirjata* (`data_export_role_member_recording`).
- `TERMS_VERSION` 2 → 3 with a new `TERMS_DATE`, the processor bullet in `content/terms.<lang>.ts`; the privacy notice's data list in `content/privacy.<lang>.ts` and `PRIVACY_DATE`; `docs/privacy/record-of-processing.md`.

### 10. The storage quota stays as it is

A member's upload to a flat no Plus covers counts toward the member's own quota (`storage-usage.ts`: the uploader's), as a co-owner's does today; on a covered flat it counts toward the Plus holders. Moving it to the owners would change the quota rule for co-owners as well, which nobody asked for. Noted here as a deliberate choice; the owner's quota view doesn't show the member's uploads to an uncovered flat.

## Risks / Trade-offs

- [A former owner keeps the right through some path that sets the role other than `setRoles()`] → `setRoles()` is the only writer of `role` after a flat's creation and invitation acceptance (which inserts `member` with no right). A Workers test asserts the invariant (no row with the right and role `owner`) after a change, an undo and a correction.
- [The member branch makes every recording write's guard heavier] → a few correlated subqueries over 1–3 owner rows by index; the 7H and reminder reads don't use `mayRecord`. Measure one write's query in the Workers test of the plan cases if it looks slow; nothing on the Free plan's CPU budget is near it.
- [Cross-spec wording: about 25 existing "A member can't …" scenarios now mean a member without the right] → "What a member with recording rights may do" states it once, as "Read-only and covered flats in the app" already does for read-only owners; their tests keep using a member without the right and stay valid. Restating each requirement was rejected as several thousand lines of delta that would drift.
- [Terms bump asks every user to accept again] → few users now; the acceptance page is in place. The guide capture needs a fresh `GUIDE_DEMO_TAG` after a terms bump.
- [The *Vain luku* chip on every member flat may look alarming to a spouse who only follows] → the band explains it and how to get the right; the chip is the user's choice in the proposal.

## Migration Plan

One additive migration (a nullable column); the previous version ignores it. No backfill: every existing member starts without the right. Rollback is a redeploy of the previous version; the column stays.

## Open Questions

None. The decisions are on #218.
