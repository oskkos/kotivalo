## Context

A flat's housing company is three columns on `properties` (name, Business ID, apartment number), asked for because form 7H needs them and edited in the flat's form by everyone with access. There is no place for who to call or how the building works.

The flat details page (`FlatDetailsPage.tsx`) is one read (`details.server.ts`) and a stack of sections; the last ones are the entries, the documents and the change history. A tenant's phone number and email address are already links there (`TenancyCards.tsx`), but the phone number isn't checked. No feature stores a link a user typed.

`recordChange()` logs and records a change; `recorded.test.ts` fails on a logged change missing from `kinds.ts`. A route of a flat doesn't compile before it is in `PLACE` (`flat-pages.ts`).

## Goals / Non-Goals

**Goals:**
- The on-call number is one tap from the flat's page.
- Text and links typed by one user are safe to show to the others with access to the flat, and later to a tenant.
- A shape the tenant's view (#207, #211) can read as it is.

**Non-Goals:**
- Sharing or copying between flats (the user's decision, 2026-12-27).
- A history of old contacts, or validity periods.
- A page of its own for the information, or an item in the flat's menu.
- Reading contacts from a paper with AI, or sending a fault report from Kotivalo.

## Decisions

### 1. A capability of its own, `building-info`

Spec, feature folder `src/features/building-info/` and event prefix `building_info`. The `properties` spec is already the longest, and the tenant's view will need this without the rest of the flat. *Alternative:* more fields on the flat's form: contacts are a list, and the form is for the tax return's details.

### 2. Two tables

`building_contacts`: `id()`, `property_id` (cascade), `kind` (text enum `maintenance`, `property_manager`, `other`), `name`, `phone`, `on_call_phone`, `email`, `website_url`, `fault_report_url` (text, nullable), `created_at`, `updated_at` (`instant`), an index on `property_id`.

`building_notes`: `property_id` as the primary key (cascade), `sauna`, `laundry`, `waste`, `parking`, `other` (text, nullable), `updated_at`. One row for a flat, written with one upsert. *Alternative:* a row for each heading: a sixth heading would need no migration, but a save would be several statements.

No column says who wrote a row: the change history does that on Plus, and account deletion then has nothing to anonymise.

This is a deliberate exception to "everything is time-bound" (CONCEPT.md §4.1): the values feed no calculation. CONCEPT.md §4.1 gets a sentence on it.

### 3. The access check is in the write

The server checks the role with `roleOf()` and answers `property_not_found` without one, as `updateProperty` does; there is no `recordingCheck()`, because the building info isn't recording (spec: "Who may see and change the building info"). A change or removal has both ids in its `WHERE` (`id` and `property_id`), so a contact can't be reached through another flat; no row back is `building_contact_not_found`.

The limit of 10 is a count before the insert. Two adds at once can pass it by one, as with the limit of 100 flats: it bounds abuse and is not a rule.

Two people saving at once: the last save wins, as with the flat's details.

### 4. The kind decides the fields, in one place

`contact-fields.ts`, pure: which of the fields each kind has. The form shows by it, and the schema's transform drops the rest, so a detail left behind by a changed kind never reaches the database. The schema (`schemas.ts`) is shared by the form and the server functions, with the reasons as codes. "At least one way to reach it" is reported under the phone field, `contact_detail_required`.

### 5. Phone numbers and links are checked, because they become `href`s

Both are pure functions in the feature:
- `parsePhone(text)`: the spec's characters and digit count. `telHref(phone)` keeps a leading `+` and the digits. The tenant's phone field stays as it is.
- `parseLink(text)`: adds `https://` when the text has no scheme (`^[a-z][a-z0-9+.-]*:`), parses with `URL`, and accepts only `http:` and `https:`, a host with a point in it and no user name or password. It stores `URL.href`. A host followed by a port without a scheme (`example.fi:8080`) reads as a scheme and is refused; the user can write `https://` in front.

React doesn't stop a `javascript:` address, so the check on the server is what protects the other users of the flat; the card also goes through `parseLink` when it draws a stored link and leaves out one that fails. Links are `target="_blank" rel="noopener noreferrer"`, with the host as visible text, so that a name can't hide where a link leads.

### 6. The card and its forms

`BuildingInfo.tsx`, a section like *Dokumentit*, below it. `FlatDetails` gets `building: { contacts, notes }` from two more queries in the page's second `Promise.all`, after the access check. The order of the contacts is a pure sort by kind, then `created_at`, then `id`.

Forms, all `<Page width="form">` and `form` in `PLACE`:
- `/properties/$propertyId/building/contacts/new`
- `/properties/$propertyId/building/contacts/$contactId`
- `/properties/$propertyId/building/notes`

They use `ChoiceField` for the kind and `TextField` for the rest, with the right keyboards (`type="tel"`, `email`, `url`). *Poista yhteystieto* asks in a dialog, as deleting a document does. *Muokkaa* links have an accessible name with the contact's name.

*Muokkaa* and not *Muuta*: it corrects a stored record and starts no period.

### 7. The change history

Kinds `building_info.contact_added`, `building_info.contact_changed`, `building_info.contact_removed` and `building_info.notes_changed`, each `{ subject: null, page: 'none' }`, as the flat's own details. No name in the change: a contact's name can be a person's, and the kind says enough. The change notifications follow from `recordChange()`.

Texts: *Talon yhteystieto lisätty*, *Talon yhteystietoa muutettu*, *Talon yhteystieto poistettu*, *Talon muistiinpanoja muutettu*.

### 8. Words

New terms in the term bank with the `translate` skill: `property_manager` (*isännöitsijä*) and `maintenance_company` (*huoltoyhtiö*). *Isännöitsijä* is in the messages already, without a term. "Talon tiedot" and not "Taloyhtiö", because the flat's form has a section *Taloyhtiö* for the tax return's details, and a flat may be in a house without a housing company.

## Risks / Trade-offs

- [The same building is typed in twice, and one of the copies goes out of date] → accepted by the user; two or three rows a flat.
- [Someone writes a door code in the notes] → the form asks not to. A code can't be recognised reliably, so saving isn't blocked.
- [The details page, already long, gets longer] → the section is near the end and shows only what is filled in. If the number proves hard to find, it can move up without a change of data.
- [A member with a 0 % share can lead the others to a harmful link] → only `http` and `https`, the host visible, no referrer; the change history shows who changed it on Plus.
- [Two more queries on the most opened page] → both by an indexed key, run in parallel with the others.

## Migration Plan

The migration only adds two tables, so the previous version keeps working and a rollback needs nothing. The backups cover D1 whole.
