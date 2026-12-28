## Context

The menu of a flat's pages is in the layout route (`FlatFrame`), and the actions are the details page's own. The server doesn't know the window's width, so what differs by width is CSS.

## Goals / Non-Goals

**Goals:** the flats list and a flat's details use a computer's window; narrower windows stay as they are.

**Non-Goals:** *Vaatii huomiota* (#338); a change to what a section or a card shows.

## Decisions

### 1. The layout route shows the actions under the menu

The layout reads what the details page has loaded (`useMatch` on the details route) and shows its actions under the menu, so nothing is loaded twice and the server renders it. The actions' state and dialogs are in a hook, `useFlatActions`, which the page and the layout each use for their own place; CSS shows one of the places. *Alternatives:* the page renders the menu itself (the menu would be mounted anew from page to page and lose the keyboard focus), or a portal (nothing on the page before the app has started).

### 2. The details page's columns follow the phone's order

The sections are split in the middle, so the order of the document is the phone's and no section is rendered twice. The columns have their own heights.

### 3. The flats list without a month's rent

When no flat has a rent this month, the summary isn't shown and the cards get the whole width, so the list never has an empty column.

## Risks / Trade-offs

- [The menu and the actions are taller than a low window] → they scroll in their own box, as the menu does now.
- [Restoring a flat can be started from the band and from *Toiminnot*] → restoring twice does nothing more.

## Migration Plan

No data. Rolling back is redeploying the previous version.
