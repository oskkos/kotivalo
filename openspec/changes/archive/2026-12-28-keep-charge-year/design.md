## Context
`/amounts` and `/charges` show the same content from 1200 px, as do `/usage-charges` and `/usage-charges/months`. Only the second of each pair has the year in its address, so choosing a year on the first navigates to the second, which mounts a new page.

## Goals / Non-Goals
**Goals:** the year survives a choice and a form.
**Non-Goals:** the phone's pages, which stay apart; the income and costs page, whose forms already return to its year.

## Decisions
1. **`/amounts` and `/usage-charges` take `?year=` too**, and choosing a year changes only it. The route stays mounted, so the browser keeps the focus. Moving the focus by hand after opening the other page was the alternative: more code for the same result.
2. **The forms carry `year` in their address** and return to `/amounts` or `/usage-charges` with it, as the one-off form already does for the income and costs page. It survives a reload, unlike router state.
3. An invalid year is ignored (`src/lib/year-search.ts`).

## Risks / Trade-offs
- On a phone `/amounts?year=2025` shows no months, so the year does nothing there. Harmless.
