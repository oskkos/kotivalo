# appearance Specification

## Purpose
The light and dark colour schemes: following the device's dark mode by default, choosing the appearance on the account page, rendering the chosen scheme on the server without a flash, contrast and colours from the scheme's palette roles in both, emails and the year summary PDF staying light, the offline page and the browser bar following the scheme, and the documentation sites' dark mode.
## Requirements
### Requirement: Following the device's dark mode
Kotivalo SHALL have a light and a dark colour scheme. When the appearance is `system`, the default for every account and for visitors who are not signed in, the app SHALL use the dark scheme while the device asks for dark mode (`prefers-color-scheme: dark`) and the light scheme otherwise. In the dark scheme the page background SHALL be `#1A1024`, cards `#2B1B3D`, the plum header cards `#3D2A55` and text `#FFF7EA`. In the light scheme the colours SHALL stay as they are today: background `#FFF7EA`, cards `#FFFFFF`, header cards and text `#2B1B3D`.

#### Scenario: A phone in dark mode gets the dark scheme
- **WHEN** a user whose appearance is `system` opens `/` on a device in dark mode
- **THEN** the page background is `#1A1024`, the flat cards are `#2B1B3D` and the text is `#FFF7EA`

#### Scenario: A phone in light mode keeps the light scheme
- **WHEN** a user whose appearance is `system` opens `/` on a device in light mode
- **THEN** the page background is `#FFF7EA` and the flat cards are `#FFFFFF`

#### Scenario: The sign-in page follows the device
- **WHEN** a visitor who is not signed in opens `/sign-in` on a device in dark mode
- **THEN** the page background is `#1A1024`

### Requirement: Choosing the appearance
The account page SHALL offer the appearance _Ulkoasu_ with three options: Laitteen mukaan (`system`), Vaalea (`light`) and Tumma (`dark`), with the current one selected. Choosing an option SHALL:
- store it on the account at once
- set the `kotivalo_color_scheme` cookie to it
- apply it to the open page without a reload

`light` and `dark` SHALL apply whatever the device asks for. The stored appearance SHALL be used on the user's other devices: signing in SHALL set the cookie from the account, and the signed-in layout SHALL put the cookie back when it differs from the account. Choosing the current option SHALL change nothing. Signing out SHALL keep the cookie.

#### Scenario: Choosing dark on a light device
- **WHEN** the user whose appearance is `system` chooses Tumma on `/account` on a device in light mode
- **THEN** the page turns dark without reloading, the account's appearance is `dark` and the `kotivalo_color_scheme` cookie is `dark`

#### Scenario: Choosing light on a dark device
- **WHEN** the user whose appearance is `system` chooses Vaalea on `/account` on a device in dark mode
- **THEN** the page background is `#FFF7EA`, and it stays light after opening `/`

#### Scenario: The appearance follows the user to another device
- **WHEN** the user has chosen Tumma on one device and then signs in on another device in light mode
- **THEN** the app is dark after sign-in and the `kotivalo_color_scheme` cookie is `dark`

#### Scenario: Back to the device's choice
- **WHEN** the user whose appearance is `dark` chooses Laitteen mukaan on a device in light mode
- **THEN** the page turns light, and the account's appearance is `system`

#### Scenario: Only the three appearances are stored
- **WHEN** the appearance server function is called with `sepia`
- **THEN** it answers with a refused input, and the account's appearance and the cookie are unchanged

#### Scenario: A change of appearance is logged
- **WHEN** the user changes the appearance from `system` to `dark`
- **THEN** an `info` line `account.color_scheme_changed` is logged with the user id and no other personal data

### Requirement: No flash of the wrong colour scheme
The page the server sends SHALL already carry the colours of the scheme in use, so that the first paint has the right colours:
- When the `kotivalo_color_scheme` cookie is `light` or `dark`, the server SHALL render that scheme.
- When it is `system` or missing, a script at the top of the page SHALL pick the scheme from `prefers-color-scheme` before the body is painted.

#### Scenario: A chosen dark scheme is rendered by the server
- **WHEN** a signed-in user whose appearance is `dark` loads `/` with JavaScript turned off
- **THEN** the page background is `#1A1024`

#### Scenario: The device's choice is applied before the first paint
- **WHEN** a user whose appearance is `system` loads `/` on a device in dark mode
- **THEN** the `html` element marks the dark scheme in the page's first rendered frame, before the app's JavaScript bundle has run

### Requirement: Contrast in both colour schemes
Every pair of a text colour and a surface it is used on SHALL have a contrast ratio of at least 4.5:1 in both schemes. In both schemes, icons, the boundaries of form fields (the outlined text input and the sign-in code boxes) and the switch's off track SHALL be at least 3:1 against the surfaces they sit on: the page and the card. A new text colour, surface or form field boundary SHALL get its pairs in both schemes. Outlined buttons, outlined chips and icon buttons, which their text or icon identifies, MAY keep a softer outline.

**No Playwright test:** the ratios are computed from the colour values; a browser would only measure the same values. The pages' rendering in the dark scheme is covered by the Playwright tests of "Following the device's dark mode".

#### Scenario: Dark text on every dark surface reaches 4.5:1
- **WHEN** the text colours `#FFF7EA`, `#D4C6E2`, `#B7A7C9` and `#A898BA` are checked against the dark surfaces `#1A1024`, `#2B1B3D` and `#3D2A55`, and each chip text against its tint
- **THEN** each pair is at least 4.5:1

#### Scenario: Dark form field boundaries reach 3:1
- **WHEN** the dark input border `#8E7BA6` is checked against the dark card `#2B1B3D` and the dark background `#1A1024`
- **THEN** each is at least 3:1

#### Scenario: Light form field boundaries reach 3:1
- **WHEN** the light form field border `#998872` is checked against the white card `#FFFFFF` and the cream background `#FFF7EA`
- **THEN** each is at least 3:1

#### Scenario: The switch's off track reaches 3:1 in both schemes
- **WHEN** the light off track `#9484A3` is checked against `#FFFFFF` and `#FFF7EA`, and the dark off track `#7E6A96` against `#2B1B3D` and `#1A1024`
- **THEN** each is at least 3:1

#### Scenario: The light scheme keeps its checks
- **WHEN** the light pairs checked today (e.g. `#2B1B3D` on `#FFF7EA`, `#5A4A6B` on `#FFFFFF`) are checked again
- **THEN** each is still at least 4.5:1

### Requirement: Colours come from the colour scheme
Components SHALL take their colours from the theme's palette, which has a light and a dark value for each role (text, surfaces, the header card, tints, lines, errors), not from the brand colours in `src/theme/tokens.ts`. Only the theme, the email layout, the year summary PDF and the offline page MAY read the brand colours (`colors` and `darkColors` in the tokens) directly. ESLint SHALL refuse an import of the brand colours anywhere else; sizes in the tokens, such as the corner radii, MAY be imported anywhere.

**No Playwright test:** a rule about where colours come from in the code; ESLint enforces it, and the rendered colours are covered by "Following the device's dark mode".

#### Scenario: A component importing the tokens is refused
- **WHEN** ESLint checks a component in `src/features/` that imports `colors` from `#/theme/tokens`
- **THEN** it reports an error that names the palette roles to use instead

#### Scenario: Every palette role has both values
- **WHEN** the theme's light and dark colour schemes are compared
- **THEN** every palette role in one has a value in the other

### Requirement: Emails and the year summary PDF stay light
Emails and the year summary PDF SHALL use the light colours whatever the user's appearance, because email clients handle dark mode in their own way and a PDF is printed and kept.

**No Playwright test:** emails and the PDF are built on the server and in a pure function; their colours are checked in Vitest.

#### Scenario: A sign-in code email to a user with the dark appearance
- **WHEN** a sign-in code email is rendered for a user whose appearance is `dark`
- **THEN** its HTML uses the background `#FFF7EA` and the text colour `#2B1B3D`

#### Scenario: The year summary PDF of a user with the dark appearance
- **WHEN** the year summary PDF is laid out for a user whose appearance is `dark`
- **THEN** its text colour is `#2B1B3D` on white pages

### Requirement: The offline page and the browser bar follow the scheme
The offline page (`/offline`) SHALL follow the `kotivalo_color_scheme` cookie, or the device when the cookie is `system` or missing, with the same background and text colours as the app. Every page SHALL give `theme-color` for both schemes: `#FFF7EA` for `(prefers-color-scheme: light)` and `#1A1024` for `(prefers-color-scheme: dark)`, and the colour of the chosen scheme alone when the appearance is `light` or `dark`. The web app manifest SHALL keep its single `theme_color` and `background_color`.

#### Scenario: The offline page on a device in dark mode
- **WHEN** a visitor without the cookie opens `/offline` on a device in dark mode
- **THEN** the page background is `#1A1024` and the text is `#FFF7EA`

#### Scenario: The offline page with the light appearance on a dark device
- **WHEN** the `kotivalo_color_scheme` cookie is `light` and `/offline` is opened on a device in dark mode
- **THEN** the page background is `#FFF7EA`

#### Scenario: theme-color for both schemes
- **WHEN** a user whose appearance is `system` loads `/`
- **THEN** the page has a `theme-color` of `#FFF7EA` for light mode and of `#1A1024` for dark mode

#### Scenario: theme-color of a chosen scheme
- **WHEN** a user whose appearance is `dark` loads `/`
- **THEN** the page has a single `theme-color` of `#1A1024`

### Requirement: The documentation sites' dark mode
The user guide and the developer reference SHALL use Kotivalo's light colours in their light theme and the dark colours in their dark theme, the accent colours included. Each colour in their theme stylesheet SHALL be a token of its scheme, and every text and accent colour SHALL be at least 4.5:1 against the background of its theme.

**No Playwright test:** the documentation sites are separate Starlight builds outside the app's Playwright run; their stylesheet is checked in Vitest.

#### Scenario: Links in the guide's dark theme are readable
- **WHEN** the guide's dark theme is checked
- **THEN** its accent colour (links, the current page in the sidebar) is at least 4.5:1 against its dark background `#1A1024`

#### Scenario: The accent colours apply to the light theme only
- **WHEN** the theme stylesheet is read
- **THEN** the light accent colours `#5A4A6B` and `#2B1B3D` are set only for `[data-theme='light']`, and `[data-theme='dark']` sets its own from the dark tokens

