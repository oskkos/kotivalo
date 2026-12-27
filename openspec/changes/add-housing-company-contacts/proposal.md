## Why

When the water leaks at night, the landlord needs the maintenance company's on-call number, and the reply to a tenant's question about the sauna slot or the bins is somewhere in an old email. A flat stores only the housing company's name and Business ID, for the tax return (issue #216).

## What Changes

- A new card *Talon tiedot* on the flat details page with the building's contacts and short notes about the building.
- **Contacts:** the maintenance company (*Huoltoyhtiö*), the property manager (*Isännöitsijä*) or another (*Muu*), each with any of a name, a phone number, an email address and a link to a website or residents' portal. The maintenance company also has an on-call number, and it and the property manager a link to a fault report form. The numbers call, the addresses open an email and the links open in a new tab. Kotivalo sends and receives nothing itself.
- **Notes:** one short text each for the sauna, the laundry room, waste, parking and other matters.
- Everyone with access to the flat sees the card and may change it, as they may edit the flat's details today, also on a read-only flat. The feature is in the free tier.
- The changes are in the change history (Plus), and the contacts and notes in the data export.
- Decided with the user on 2026-12-27:
  - The information is stored for each flat. Two flats in the same building are filled in separately: no linking and no copying.
- Decided in this proposal, to confirm in the review:
  - No validity periods. An old on-call number is of no use and no tax figure depends on it, so a change replaces the old value.
  - The form asks not to write door codes in the notes, because everyone with access to the flat sees them. It doesn't block saving.
- Left out: the tenant's view of the same information (#207, #211), filling it in from a housing company's paper with AI, and any change to the housing company's name and Business ID, which stay in the flat's own form.

## Capabilities

### New Capabilities

- `building-info`: a flat's building contacts and notes: what they hold, who may change them, and the card on the flat details page.

### Modified Capabilities

- `properties`: the flat details page has the card *Talon tiedot*; deleting a flat removes its contacts and notes.
- `change-history`: changes to the building info are recorded, and open no page.
- `data-export`: the export holds the contacts and the notes.
- `plus`: the building info can be changed on a read-only flat.
- `privacy`: the privacy notice names the contacts.

## Impact

- **Tables:** two new ones, `building_contacts` and `building_notes`, both with `ON DELETE CASCADE` from `properties`. The migration only adds tables.
- **Features:** a new folder `src/features/building-info/`; `properties/` (the details page and its read), `change-history/kinds.ts` and `texts.ts`, `data-export/`, `privacy/content/`.
- **Routes:** three forms under `/properties/$propertyId/building/`: a new contact, a contact and the notes.
- **Messages and term bank:** Finnish, Swedish and English; new terms for the property manager and the maintenance company.
- **Personal data:** new: a contact person's name, phone number and email address, recorded by the user. The privacy notice (`PRIVACY_DATE`) and `docs/privacy/record-of-processing.md` are updated. `TERMS_VERSION` stays: the terms already cover data a user records about other people, and there is no new subprocessor.
- **UI screens and the Design canvas:** *Asunnon tiedot* gets the card. The canvas has no board for the card or its forms; they are built from the page's existing cards and the app's form pattern.
- **User guide:** `asunnot.mdx` in three languages, and the pages citing the changed requirements.
- **Dependencies:** none.
