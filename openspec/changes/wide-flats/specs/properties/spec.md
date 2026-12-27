## ADDED Requirements

### Requirement: The flat details page in two columns on wide screens
In a window 1200 px or wider, the flat details page ("The flat details page") SHALL show the flat's card with its address and owners across the page, and below it two columns: on the left this month's rent or the note that the flat is vacant, the warning about earlier months, the tenancy, the charges and the usage charges, and on the right the latest entries, the documents, *Talon tiedot* and the latest changes. The sections SHALL keep their content, and in a narrower window their order in one column.

#### Scenario: The rent and the latest entries side by side
- **WHEN** Annika opens the details page of `Kuusikuja 3 B 12`, where `Aino Koski` is the tenant, in a window of 1280 × 800 px
- **THEN** the flat's card is across the page, this month's rent is under it on the left and the latest entries on the right at the same height, and the documents are below the entries

#### Scenario: A phone has the sections in one column
- **WHEN** Annika opens the same page in a window of 390 × 844 px
- **THEN** the latest entries are below the usage charges, in the same column as this month's rent

## MODIFIED Requirements

### Requirement: The flat's actions beside its details on wide screens
In a window 900 px or wider, the flat details page SHALL show the items of its menu ("The flat details page") in a panel beside the page instead of behind the menu button, which SHALL NOT be shown. The panel SHALL have two groups: *Asunnon sivut* with Charges, Rent payments, Entries, Documents and Ownership and sharing, and *Toiminnot* with Edit flat, End tenancy and Add tenant, and below them, apart from the others, *Arkistoi asunto* or *Palauta listalle* and *Poista asunto*. In a window 1200 px or wider only *Toiminnot* SHALL be shown, under the menu of the flat's pages on the left of the page ("A flat's pages in a menu on wide screens"). The panel SHALL follow the menu's rules on who sees which item, and each item SHALL do what it does in the menu. In a narrower window the menu SHALL stay as it is. When the window is narrower than the page column and the panel side by side, the panel SHALL move below the page.

#### Scenario: An owner sees the actions beside the page
- **WHEN** Annika, an owner of `Kuusikuja 3 B 12` with `Aino Koski`'s tenancy running from `2025-03-01` without an ending, opens its details page in a window of 1190 × 800 px
- **THEN** the panel shows *Asunnon sivut* with Charges, Rent payments, Entries, Documents and Ownership and sharing, and *Toiminnot* with Edit flat, End tenancy, Add tenant, *Arkistoi asunto* and *Poista asunto*, and the page has no menu button

#### Scenario: A member's panel
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12`, opens its details page in a window of 1280 × 800 px
- **THEN** the panel shows Edit flat and *Arkistoi asunto*, and no End tenancy, Add tenant or *Poista asunto*

#### Scenario: Archiving from the panel
- **WHEN** Annika selects *Arkistoi asunto* in the panel and confirms
- **THEN** she lands on `/` with a notice naming `Kuusikuja 3 B 12`, as when archiving from the menu

#### Scenario: A tablet window keeps the menu
- **WHEN** Annika opens the details page of `Kuusikuja 3 B 12` in a window of 820 × 1180 px
- **THEN** the page shows the menu button and no actions panel

#### Scenario: The actions beside the page and the menu
- **WHEN** Annika opens the details page of `Kuusikuja 3 B 12` in a window of 1280 × 800 px
- **THEN** the menu *Asunnon sivut* is on the left of the page with *Asunnon tiedot* marked as current, *Toiminnot* is under the menu, and the page does not scroll sideways

#### Scenario: Another page of the flat has no actions
- **WHEN** Annika selects *Kirjaukset* in the menu *Asunnon sivut* in a window of 1280 × 800 px
- **THEN** the entries page has the menu in the same place, and no *Toiminnot*
