## MODIFIED Requirements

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
