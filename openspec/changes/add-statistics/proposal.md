## Why

A landlord can see a year as form 7H rows, but not how the rental is doing over time: whether the result is growing, whether the rent keeps up with the charges, or what a vacancy cost. #37 asks for a statistics page, and a potential user interviewed in December 2026 named trends shown as graphs as something they want. The data is already recorded and the page is part of Kotivalo Plus, so it can be built before payments (#185).

## What Changes

- **A new page, _Tilasto_ (`/statistics`),** in the bottom bar and the side navigation, following the canvas's Statistics sketch with the changes below.
- **The net result as bars,** for the 12 latest full months or by year, with the sum of the period and its difference from the period before in euros. Net result is the income minus the costs, before loan interest, principal and taxes.
- **Occupancy rate and costs as a share of income** for the same period.
- **The rent and the charges of one flat over time,** as two stepped lines drawn from the recorded periods. They need no recorded payments, so they show something from the first day. This is not in the sketch.
- **Whose figures and which flat:** the year summary's person selector (own share, another owner, whole flats) and a flat selector.
- **How the figures are counted** (decided in the exploration of #37):
  - Rent counts in the month it is for, not the month it was paid, so a payment made on 31 October for November doesn't give October two rents. A year's income can therefore differ from the Taxes page, and the page says so.
  - Improvements and financing charges count in full in the month paid, whatever their tax treatment, because the page shows money, not tax.
  - A flat's statistics start from the first month with a recorded rent payment or entry. Charges are known from their start dates even when nobody recorded the rent of those years, and without this rule the years before Kotivalo would look like losses.
  - Only full months count, and a comparison is shown only when there is data for the whole period compared with.
  - Occupancy counts from the flat's first tenancy, so living in the flat before letting it doesn't lower the rate.
- **Comes with Kotivalo Plus:** the page covers the flats that someone's Plus covers and names the user's other flats. Without any, it shows a short introduction with the Plus mark. The Plus card lists the statistics.
- **Accessible charts:** each chart's figures are also available as a table, and colour is never the only difference.

Differences from the sketch, where it would mislead: bars instead of a smoothed curve (a smoothed line draws values that don't exist, and the sketch has no room for a month below zero), and the current year compared with the same months of the year before, not with the whole year.

**Not in this change:** yield on the purchase price, loans (#35), the forecast (#142) and the sketch's automatic insight sentence.

## Capabilities

### New Capabilities

- `statistics`: the statistics page: what it covers, how a month's net result is counted and where a flat's statistics start, the net result chart and its comparison, occupancy rate, costs as a share of income, the rent and charges of a flat over time, the person and flat selectors, and the figures as a table.

### Modified Capabilities

- `navigation`: _The bottom navigation bar_ gets a fifth item and shows on the statistics page; _The side navigation on wide screens_ gets Statistics between Taxes and Account.
- `plus`: _The Kotivalo Plus card on the account page_ lists the statistics; _The Plus mark in the app_ marks the statistics page's introduction and its note on flats without Plus.
- `layout`: _The content column on wide screens_ gives the statistics page the 720 px column.
- `accessibility`: _Automated accessibility check of the pages_ scans the statistics page.

## Impact

- **Tables:** none added or altered. Everything is computed when the page opens.
- **Code:**
  - `features/statistics/`: the pure calculations, the server function, the page and the charts.
  - `features/year-summary/`: the choice of holder moves to a shared function, and the person selector takes plain props so both pages use it.
  - `features/transactions/` and `features/plus/`: a read of all the years' entries without receipts; the Plus card's text.
  - `components/BottomNav.tsx`, `SideNav.tsx`, `nav-items.tsx`; a new route `src/routes/_authed/statistics.tsx`.
- **Dependencies:** none. The charts are drawn as SVG in React.
- **Limits:** the Workers Free plan allows 10 ms of CPU a request. Up to ten years and ten flats are counted in one pass, measured in the same commit as the calculation (design, decision 4).
- **Personal data:** no new kind, no new recipient. The privacy notice, the record of processing and `TERMS_VERSION` don't change. The page shows what everyone with access to a flat can already see.
- **UI:** the new page (Design canvas: "Tilasto"), the bottom bar, the side navigation and the Plus card.
- **Docs:** CONCEPT.md (the navigation's state, the open question on ownership shares), `docs/agents/current-state.md`, a new user guide page in three languages, the install dialog's screenshots, the term bank (statistics, net result, occupancy rate).
