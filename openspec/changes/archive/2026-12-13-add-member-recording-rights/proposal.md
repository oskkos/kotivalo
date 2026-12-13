## Why

A member with a 0 % share can only look at a flat. In practice spouses often run flats together while one of them owns them, and a user asked for exactly that: one spouse owns two flats 100 %, the other was invited as a member and can't record anything (#218). A token share such as 0.01 % is no workaround, because it distorts both people's form 7H figures. Decisions were settled on the issue on 2026-12-12.

At the same time the flats list doesn't show which flats the user can't record on unless the reason is the free tier: a member's flats look like the user's own. The *Vain luku* chip should mark every flat the user can't record on.

## What Changes

- **Recording rights for a member.** Any owner of a flat can grant a member recording rights on the Ownership and sharing page (*Saa kirjata*, off by default) and revoke them. A member with the right records whatever an owner records: tenancies, rents, one-off months, rent payments and deposit returns, entries and receipts, documents, charges and the financing charge treatment, usage charges, an improvement's deduction choice. Owners only: changing ownership, inviting, removing members, deleting the flat, and granting or revoking the right.
- **The owners' plan decides.** A member with the right records when the flat is recordable for at least one of its owners. The member's own Plus doesn't open a flat that is read-only for its owners.
- **The right ends with ownership.** When a user's role changes from owner to member (a sale, a divorce, an undone change), their recording right is cleared, so a former owner can't keep recording.
- **The *Vain luku* chip and band for every flat the user can't record on.** The flats list marks a member's flats without the right, and a member's flats whose owners can't record, as well as the free tier's read-only flats. The details page starts with a *Vain luku* band that says why: the free tier (as now), no recording right (an owner can give one), or the owners' plan. The pages' "only owners …" notes say instead that the user can't record and an owner can give the right.
- **Reminders** go to members with the right as they do to owners.
- **Change history** records granting and revoking the right.
- **The data export** shows the right with the user's role.
- **Terms and privacy:** the terms' processor section says that a member with recording rights handles the tenants' data on the owners' behalf; `TERMS_VERSION` goes up, so every user accepts the terms again. The privacy notice names the recording right as data kept about a member (`PRIVACY_DATE`), and `docs/privacy/record-of-processing.md` follows.
- Unchanged: the year summary (a 0 % share has no form 7H figures), the storage quota (a member's upload to a flat no Plus covers counts toward the member's own quota, as a co-owner's does), editing the flat's details (already open to everyone with access).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sharing`: granting and revoking a member's recording rights on the Ownership and sharing page, and who may record on a flat across the other specs' owner actions.
- `ownership`: roles follow the current shares, and the right is cleared when an owner becomes a member.
- `plus`: the plan rule for a member with the right, and the *Vain luku* chip and band for every flat the user can't record on.
- `transactions`: the bottom bar's new entry form lists the flats the user can record on, a member's flats with the right included.
- `reminders`: members with the right get a covered flat's reminders.
- `change-history`: granting and revoking the right are recorded.
- `data-export`: the role carries the recording right.
- `privacy`: the terms' processor section and the privacy notice's list of data.

## Impact

- **Tables:** `property_access` gets `recording_granted_at` (an instant, null without the right). No new table.
- **Server:** `mayRecord` (`src/server/db/plan.ts`) and the pure `planStanding()` (`features/plus/standing.ts`) gain the member rule in step, tested against `standing.cases.ts`; `recordingCheck` gives `sharing_owner_only` only to a member without the right; the ownership repository clears the right when it sets a role to member; the sharing repository and server functions grant and revoke; reminder recipients; the data export's access rows.
- **UI screens:** the Ownership and sharing page (a switch on each member's row for owners, a mark *Saa kirjata* for everyone); the flats list chips (`PlanChip`); the flat details page band (`ReadOnlyBand`); the pages that check `role === 'owner' && canRecord` (entries, documents, Tenancy, rent month, charges, charge amounts, usage charges, the flat details menu) check `canRecord`; the bottom bar's new entry form. Design canvas: "Omistus ja omistusmuutokset" shows the sharing page's people list, without a switch; there is no screen for the right or for the member's band.
- **Messages:** new and reworded Finnish, Swedish and English messages; the member notes (`*_member_note`) reworded.
- **Docs:** terms and privacy content, `TERMS_VERSION`, `PRIVACY_DATE`, `docs/privacy/record-of-processing.md`, CONCEPT.md §4.4 and §4.6, CLAUDE.md, the user guide's sharing and Plus pages.
