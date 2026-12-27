# building-info Specification

## Purpose
The contacts and short notes of a flat's building (_Talon tiedot_): the maintenance company, the property manager and others to call or write to, and how the sauna, the laundry room, waste and parking work, shared by everyone with access to the flat.
## Requirements
### Requirement: Adding a building contact
A user with access to a flat SHALL be able to add contacts of the flat's building with *Lisää yhteystieto* on the flat details page ("The building info on the flat details page"). A contact SHALL have a kind: *Huoltoyhtiö* (`maintenance`), *Isännöitsijä* (`property_manager`) or *Muu* (`other`), with none chosen at first. It SHALL have these details, each optional except as below:
- a name, at most 100 characters
- a phone number
- an email address
- a link to a website or a residents' portal
- for a maintenance company, an on-call number (*Päivystysnumero*)
- for a maintenance company and a property manager, a link to a fault report form

The form SHALL show only the fields of the chosen kind, and the server SHALL ignore a detail the kind doesn't have. The kind SHALL be required, and at least one of the phone number, the on-call number, the email address and the links. The name SHALL be required for the kind *Muu*. A flat MAY have several contacts of the same kind, and at most 10 contacts in all; an eleventh SHALL be refused with the reason `building_contact_limit`.

Spaces around a value SHALL be dropped and an empty field stored as missing. A phone number SHALL have 3 to 20 digits, with nothing but digits, spaces, hyphens, parentheses and a `+` at the start, at most 30 characters. A link SHALL be a web address with `http` or `https`, at most 500 characters, with a host that has a point in it and without a user name or a password; `https://` SHALL be added to one written without it. Invalid details SHALL show an error under the field, and nothing SHALL be saved. After saving, the user SHALL land on the flat details page.

#### Scenario: Adding the maintenance company
- **WHEN** Annika adds to `Kuusikuja 3 B 12` a contact of the kind *Huoltoyhtiö* with the name `Tampereen Talohuolto`, the phone number `03 123 4567` and the on-call number `0400 123 456`
- **THEN** she lands on the details page of `Kuusikuja 3 B 12`, whose *Talon tiedot* card shows `Tampereen Talohuolto` with both numbers

#### Scenario: The form shows the fields of the kind
- **WHEN** Annika chooses *Huoltoyhtiö*, then *Isännöitsijä* and then *Muu* on the form
- **THEN** the on-call number is asked only for *Huoltoyhtiö*, and the link to the fault report form for *Huoltoyhtiö* and *Isännöitsijä*

#### Scenario: A detail of another kind is not stored
- **WHEN** a contact of the kind `property_manager` with the phone number `03 765 4321` and the on-call number `0400 123 456` is sent to the server
- **THEN** it is saved without an on-call number

#### Scenario: A contact without a way to reach it is not saved
- **WHEN** Annika chooses *Isännöitsijä*, gives only the name `Maija Virtanen` and saves
- **THEN** the form says that a phone number, an email address or a link is needed, and nothing is saved

#### Scenario: Another contact needs a name
- **WHEN** Annika chooses *Muu*, gives the phone number `03 123 4567` without a name and saves
- **THEN** the name field shows an error, and nothing is saved

#### Scenario: A phone number with text is not saved
- **WHEN** the phone number `0400 123 456 iltaisin`, `12` or `1+23456` is saved
- **THEN** the field shows that the phone number is not valid, and nothing is saved

#### Scenario: A link without https
- **WHEN** Annika saves the link `isannointi.example.fi/asukas`
- **THEN** it is stored as `https://isannointi.example.fi/asukas`

#### Scenario: A link that is not a web address is not saved
- **WHEN** the link `javascript:alert(1)`, `ftp://example.fi`, `https://user:pass@example.fi` or `portaali` is saved
- **THEN** the field shows that the link is not valid, and nothing is saved

#### Scenario: The eleventh contact is refused
- **WHEN** `Kuusikuja 3 B 12` has 10 contacts and an eleventh is sent to the server
- **THEN** it is refused with the reason `building_contact_limit`, and the flat has 10 contacts

### Requirement: Changing and removing a building contact
A user with access to a flat SHALL be able to change a contact with *Muokkaa* beside it on the flat details page. The form SHALL open with the contact's current details, also its kind, and the checks of "Adding a building contact" SHALL apply. When the kind is changed, the details the new kind doesn't have SHALL be removed on saving. The new details SHALL replace the old ones, which SHALL NOT be kept.

The form SHALL have *Poista yhteystieto*, which SHALL ask for a confirmation and then remove the contact. After saving, removing or closing the form the user SHALL land on the flat details page. A contact that doesn't exist, or is another flat's, SHALL behave as not found.

#### Scenario: Changing the on-call number
- **WHEN** Annika changes the on-call number of `Tampereen Talohuolto` from `0400 123 456` to `0400 654 321` and saves
- **THEN** the card shows `0400 654 321` and not `0400 123 456`

#### Scenario: Changing the kind drops the on-call number
- **WHEN** a contact of the kind *Huoltoyhtiö* with the phone number `03 123 4567` and the on-call number `0400 123 456` is changed to *Isännöitsijä* and saved
- **THEN** it is stored with the phone number and without an on-call number

#### Scenario: Removing a contact
- **WHEN** Annika selects *Poista yhteystieto* on the form of `Tampereen Talohuolto` and confirms
- **THEN** she lands on the details page, and the card has no `Tampereen Talohuolto`

#### Scenario: Not confirming keeps the contact
- **WHEN** Annika selects *Poista yhteystieto* and then *Peru*
- **THEN** the form stays open and the contact is kept

#### Scenario: A contact through another flat's address
- **WHEN** Annika has access to `Kuusikuja 3 B 12` and `Koivupolku 7 A 4`, and a change to a contact of `Kuusikuja 3 B 12` is sent to the server with the id of `Koivupolku 7 A 4`
- **THEN** it is refused as not found, and the contact is unchanged

### Requirement: Notes about the building
A user with access to a flat SHALL be able to write short notes about its building: *Sauna*, *Pesutupa*, *Jätteet*, *Pysäköinti* and *Muuta*, each at most 500 characters and each optional. One form SHALL hold all five, opened from the flat details page, with the current texts in it. Spaces around a text SHALL be dropped, line breaks inside it kept, and an empty text stored as missing. The new texts SHALL replace the old ones, which SHALL NOT be kept. A text that is too long SHALL show an error under the field, and nothing SHALL be saved.

The form SHALL say that everyone with access to the flat sees the notes and that door codes don't belong in them. It SHALL NOT block saving.

#### Scenario: Writing notes
- **WHEN** Annika writes `Vuoro lauantaisin klo 18` in *Sauna* and `Paikka 14, avain huoltoyhtiöltä` in *Pysäköinti* and saves
- **THEN** the *Talon tiedot* card shows the two notes with their headings, and no *Pesutupa*, *Jätteet* or *Muuta*

#### Scenario: Clearing a note
- **WHEN** Annika empties *Sauna* on a flat that has notes in *Sauna* and *Pysäköinti*, and saves
- **THEN** the card shows only *Pysäköinti*

#### Scenario: A note that is too long is not saved
- **WHEN** Annika writes 501 characters in *Jätteet* and saves
- **THEN** the field shows that the text is too long, and nothing is saved

#### Scenario: The form warns about door codes
- **WHEN** Annika opens the notes form of `Kuusikuja 3 B 12`
- **THEN** it says that everyone with access to the flat sees the notes and that door codes don't belong in them

### Requirement: The building info on the flat details page
The flat details page SHALL have a section *Talon tiedot* below the documents, for everyone with access to the flat. It SHALL show:
- the contacts, maintenance companies first, then property managers, then others, and those of the same kind in the order they were added: each with its name, its kind and the details it has, and *Muokkaa*
- the notes that have a text, each under its heading, with their line breaks
- *Lisää yhteystieto*, and *Muokkaa muistiinpanoja*, or *Lisää muistiinpanoja* when there are none

A contact without a name SHALL show its kind in the name's place. A maintenance company's on-call number SHALL come before its phone number, named *Päivystys*. A phone number SHALL be a link that calls it and an email address a link that opens an email to it. The links SHALL open in a new tab, without telling the other site which page they were opened from, and SHALL show the host they lead to beside their name: *Verkkosivu* or *Vikailmoitus*. The texts SHALL be shown as plain text.

A flat without contacts and notes SHALL show a line that says what the section is for, with *Lisää yhteystieto* and *Lisää muistiinpanoja*.

#### Scenario: Calling the on-call number
- **WHEN** Jussi opens the details page of `Kuusikuja 3 B 12`, whose maintenance company has the on-call number `0400 123 456` and the phone number `03 123 4567`
- **THEN** *Päivystys* `0400 123 456` comes first and is a link to `tel:0400123456`, and `03 123 4567` a link to `tel:031234567`

#### Scenario: The links of a property manager
- **WHEN** the property manager `Isännöinti Virtanen` has the email address `maija@isannointi.example.fi`, the website `https://portaali.example.fi/asukas` and the fault report form `https://viat.example.fi/uusi`
- **THEN** the card has a link to `mailto:maija@isannointi.example.fi`, *Verkkosivu* with `portaali.example.fi` and *Vikailmoitus* with `viat.example.fi`, and the last two open in a new tab

#### Scenario: The order of the contacts
- **WHEN** a flat got, in this order, the contacts `Lukkoapu` (*Muu*), `Isännöinti Virtanen` (*Isännöitsijä*) and `Tampereen Talohuolto` (*Huoltoyhtiö*)
- **THEN** the card lists `Tampereen Talohuolto`, `Isännöinti Virtanen` and `Lukkoapu`

#### Scenario: A contact without a name
- **WHEN** the maintenance company has only the on-call number `0400 123 456`
- **THEN** the card shows *Huoltoyhtiö* once, as the contact's name, with the number

#### Scenario: A flat without building info
- **WHEN** Annika opens the details page of a flat with no contacts and no notes
- **THEN** *Talon tiedot* says what it is for and shows *Lisää yhteystieto* and *Lisää muistiinpanoja*

### Requirement: Who may see and change the building info
Everyone with access to a flat SHALL be able to see and change its building info, as they may edit its details ("Editing a flat"): the owners, and the members with and without recording rights, also on a flat that is read-only for them ("What a read-only flat allows") or that they have archived. A user without access SHALL see that the flat was not found, and the server SHALL refuse their changes as not found, without revealing whether the flat exists. A former owner without access SHALL NOT see it.

#### Scenario: A member changes the building info
- **WHEN** Liisa, a member of `Kuusikuja 3 B 12` without recording rights, adds the property manager `Isännöinti Virtanen` with the phone number `03 765 4321`
- **THEN** it is saved, and Annika sees it on the details page of `Kuusikuja 3 B 12`

#### Scenario: The building info of a read-only flat
- **WHEN** `Koivupolku 7 A 4` is read-only for Annika, and she adds a contact and a note to it
- **THEN** both are saved

#### Scenario: Another user can't reach the building info
- **WHEN** Pekka, who has no access to `Kuusikuja 3 B 12`, opens the form of its new contact, and sends a contact, a change, a removal and notes for it to the server
- **THEN** he sees that the flat was not found, each is refused as not found, and nothing changes

#### Scenario: A former owner can't see the building info
- **WHEN** Annika owned `Mäntytie 2 C 31` until `2025-06-30`, has no access to it now, and asks the server for its details
- **THEN** the flat is not found

