## Why

A tenancy can only be saved with the day its lease was made, which can't be in the future (#366). Whoever adds a coming tenancy whose lease is still being signed must either wait or type a date that isn't true yet. Once saved, the tenancy looks the same as an agreed one, so a co-owner can take it as settled. The lease as a PDF (#341) is also made from a saved tenancy, before the day it is signed is known.

## What Changes

- **The new tenant form** asks whether the lease is made: *Ei vielä* or *On tehty*.
  - *Ei vielä* asks for no date. *On tehty* asks for *Sopimus tehty*, which still can't be in the future.
  - The choice defaults to *Ei vielä* when the start is in the future, and otherwise to *On tehty*, with *Sopimus tehty* following the start as now.
  - The *Vuokrasopimus* file section is shown only with *On tehty*: there is no signed lease yet to attach.
- **Correcting a tenancy** has the same choice. Choosing *Ei vielä* there undoes a mistaken mark.
- **Showing it:**
  - The Tenancy page and the page of another tenancy show *Sopimus tekemättä* beside the tenancy's status, and *Sopimus tehty* reads *Ei vielä*.
  - The other tenancies listed on the Tenancy page show it too, as a coming tenancy usually sits there while the current tenant serves their notice.
  - The flat's card on the flats list shows it for the tenancy the card is about: the running one, or the next one of a vacant flat.
- **Marking it made:** on a tenancy whose lease isn't made, owners see *Merkitse sopimus tehdyksi*. It opens a dialog with the date (today by default, not in the future) and an optional file for the signed lease. The lease is stored as on the new tenant form, dated on that day.
- **Attention:** from the day after its start, a running tenancy whose lease isn't marked made is an item on the attention card and row, *Vuokrasopimus tekemättä*, until it is marked made or the tenancy ends.
- **Notice periods:** a lease not made counts as made on or after `2026-10-01`, so the landlord's notice follows the newer rule. The ending form's hint says so.
- **Nothing else changes:** the start date is always required, and the rent, payments, reminders, rent invoices and the year summary work as for any tenancy.
- **Change history:** marking made is a change of its own, *Sopimus merkitty tehdyksi*. A choice changed in the correction form is a correction, as now.
- **Data export:** the *Sopimus tehty* column of a tenancy whose lease isn't made is empty.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tenancies`: "Adding a tenant", "Tenancy dates and details", "The tenancy page", "Notice periods" and "Correcting a tenancy" change; a new requirement "Marking a tenancy's contract made".
- `documents`: "Attaching the lease on the new tenant form" is shown only for a lease that is made, and the lease can also be attached when marking the contract made.
- `properties`: "Listing flats" shows a lease not made on the flat's card.
- `attention`: a new kind of item, "A contract not made needs attention", and its place in "What needs attention".
- `change-history`: "Recording a flat's changes" lists marking a contract made.
- `data-export`: "What the data export contains" says how a lease not made is exported.

## Impact

- **Tables:** `tenancies` gets one column, `contract_pending` (integer boolean, not null, default 0). The migration only adds it, so existing tenancies count as made and the previous version keeps working after a rollback. `contract_made` stays `NOT NULL`: making it nullable would need a table rebuild (design.md, decision 1).
- **Code:**
  - `features/tenancies/`: the schema, rules, notice period, repository, server functions (`createTenancy`, `updateTenancy`, a new `markContractMade`), `TenancyForm.tsx`, `TenancyCards.tsx`, a new dialog, the ending hint and the flat's card status.
  - `features/attention/`: a new item kind.
  - `features/change-history/`: a new kind and how it reads.
  - `features/data-export/`: the empty column.
  - `e2e/support/tenancies.ts`: `addTenant` chooses *On tehty* when given a contract made date.
- **Server functions:** one new POST function, `markContractMade`, behind `recordOnFlat` as the other tenancy writes. In the open demo it is refused like every POST.
- **Messages:** new keys in fi, sv and en (the choice, the chip, the dialog, the attention item, the change's kind, the ending hint's variant, a new reason), written with the `translate` skill.
- **Screens:** the new tenant form *Uusi vuokralainen*, the correction form, the Tenancy page, the page of another tenancy, the flats list's cards, and the attention card and dialog. The Design canvas has no screen for a lease not made; the chip follows the tenancy status chips, and the dialog follows the occupants dialog.
- **Privacy and terms:** no new kind of personal data: the contract made date is already stored, and whether it is made yet says nothing more about the tenant. The privacy notice, the record of processing and `TERMS_VERSION` don't change.
- **Guide:** `vuokralainen.mdx`, `asunnot.mdx` (the card and the attention items) and `vuokrasuhteen-paattyminen.mdx` (the notice rule), with their `sv/` and `en/` pages.
- **Order:** #365 (several tenants in one tenancy) changes the same form, so it isn't built at the same time as this change. #341 builds on this.
- **Out:** several draft leases for one flat (tenancies still can't overlap) and electronic signing (#363).
