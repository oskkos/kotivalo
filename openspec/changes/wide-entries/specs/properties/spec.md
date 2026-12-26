## MODIFIED Requirements

### Requirement: The flat's actions beside its details on wide screens
In a window 900 px or wider, the flat details page SHALL show the items of its menu ("The flat details page") in a panel beside the page instead of behind the menu button, which SHALL NOT be shown. The panel SHALL have two groups: *Asunnon sivut* with Charges, Rent payments, Entries, Documents and Ownership and sharing, and *Toiminnot* with Edit flat, End tenancy and Add tenant, and below them, apart from the others, *Arkistoi asunto* or *Palauta listalle* and *Poista asunto*. In a window 1200 px or wider the panel SHALL have only *Toiminnot*, because the flat's pages are in the menu beside the page ("A flat's pages in a menu on wide screens"). The panel SHALL follow the menu's rules on who sees which item, and each item SHALL do what it does in the menu. In a narrower window the menu SHALL stay as it is. When the window is narrower than the page column and the panel side by side, the panel SHALL move below the page.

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
- **THEN** the menu *Asunnon sivut* is on the left of the page with *Asunnon tiedot* marked as current, *Toiminnot* is on its right, and the page does not scroll sideways
