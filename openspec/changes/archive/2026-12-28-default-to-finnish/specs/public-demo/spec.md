## MODIFIED Requirements

### Requirement: Entering the demo without an account
In the demo a visitor who has not chosen a role SHALL be sent to `/demo` from `/`, `/sign-in` and every page that needs a signed-in user. `/demo` SHALL say that the demo is a look at Kotivalo with made-up data and that changes are not saved, and SHALL be in the language the visitor has chosen in the demo or on the page they came from, or else in Finnish ("Choosing the language before sign-in"). It SHALL have the language menu, the links to the privacy notice and the terms, and one button for each role:
- **Annika**: three flats and Kotivalo Plus
- **Oskari**: the free tier, one flat of his own and one shared with Annika

Choosing a role SHALL open `/` as that person, with no email address, code, name or acceptance of the terms asked. The role SHALL be kept in a cookie until the browser is closed. The buttons SHALL work before the page's scripts have loaded. The demo SHALL accept no other way of signing in and make no accounts. Outside the demo `/demo` SHALL be shown as a page that was not found.

#### Scenario: A visitor enters as Annika
- **WHEN** a visitor opens the demo's `/` and selects Annika on `/demo`
- **THEN** they see the flats list with `Koivukatu 8 A 14`, and no email address or code was asked for

#### Scenario: A page address without a role leads to the role page
- **WHEN** a visitor who has not chosen a role opens `/statistics` or `/sign-in` in the demo
- **THEN** they are on `/demo`

#### Scenario: The role page is in Finnish without a choice
- **WHEN** a visitor whose browser language is English, who has chosen no language, opens the demo's `/`
- **THEN** `/demo` is in Finnish

#### Scenario: The language comes along from the front page
- **WHEN** a visitor opens the demo at `/?language=sv`, as the Swedish front page links to it
- **THEN** `/demo` is in Swedish

#### Scenario: Choosing the language before entering
- **WHEN** a visitor chooses Svenska on `/demo` and then Oskari
- **THEN** the flats list is in Swedish

#### Scenario: An unknown role is no one
- **WHEN** a request in the demo carries the role cookie with a value that is neither `annika` nor `oskari`
- **THEN** it is treated as not signed in

#### Scenario: The role page exists only in the demo
- **WHEN** `/demo` is opened in production
- **THEN** the page says that it was not found, and the role cookie signs nobody in

### Requirement: The band names the demo and the role
Every page of the demo opened in a role SHALL show at its top a band that names the demo and the person, says _Kotivalo Plus_ or _Ilmaisversio_ by the role, and has two links: _Vaihda roolia_, which opens `/demo`, and _Luo ilmainen tili_, which opens `https://kotivalo.app/sign-in` in the page's language. Outside the demo the band SHALL NOT be shown.

#### Scenario: The band names Annika
- **WHEN** a visitor in the role of Annika opens the flats list in Finnish on a 390 × 844 px screen
- **THEN** the band shows the demo, `Annika` and _Kotivalo Plus_, the link _Luo ilmainen tili_ points to `https://kotivalo.app/sign-in?language=fi`, and the page doesn't scroll sideways

#### Scenario: Changing the role
- **WHEN** a visitor in the role of Annika selects _Vaihda roolia_ and then Oskari
- **THEN** the flats list is Oskari's and the band shows `Oskari` and _Ilmaisversio_

#### Scenario: Changing the role in another tab
- **WHEN** a visitor has the demo open as Annika in one tab, changes to Oskari in another, and opens `/account` from the navigation of the first
- **THEN** the band of the first tab shows `Oskari` and _Ilmaisversio_, like the page's data

#### Scenario: No band outside the demo
- **WHEN** a signed-in user opens `/` in production
- **THEN** no demo band is shown
