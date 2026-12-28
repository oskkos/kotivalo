## Context

The summary computes every flat's rows already and sends only their sum to the browser. The form 7H page loads one flat. The server doesn't know the window's width, so what differs by width is CSS.

## Goals / Non-Goals

**Goals:** compare the flats' rows in one view, and go from flat to flat while filling in the form.

**Non-Goals:** a change to any figure, to the PDF or to what a check says; buttons for the years.

## Decisions

### 1. The cards and the table are both on the page

CSS shows one of them, as in the other views of #323. Everything else is rendered once and placed by the grid. *Alternative:* `useMediaQuery` (the server and the browser would render different pages).

### 2. The form 7H page's flats come from ownership alone

The list needs the flats of the summary, not their figures, so the loader reads the ownership of the user's flats (one more query) and applies the summary's own rule (`ownedInYear`, former flats only for the own share). *Alternative:* the whole summary (every flat's payments, entries and charges for a list of addresses).

### 3. The rows are in the middle, the details on the right

As on the board. The document keeps the phone's order (checks, details, rows), so from 1200 px the keyboard goes to the right column before the middle one. Each column is a whole of its own, so the order still makes sense. *Alternative:* another order in the document (the phone's page would change).

### 4. The open rows are one flat's

The page stays mounted from flat to flat, so the keyboard focus stays in the list. The open breakdowns are kept with the flat, the year and the person, so another flat starts closed.

## Risks / Trade-offs

- [The names of form 7H's rows are long] → they wrap under the row's number, and the table scrolls in its own box if it must.
- [The table and the cards show the same names] → one of them is always `display: none`, so a screen reader has one.

## Migration Plan

No data. Rolling back is redeploying the previous version.
