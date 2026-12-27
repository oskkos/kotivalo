## Context

See the proposal. The wide page, the flat's menu and `FlatPageHeader`'s `wideActions` are from `wide-entries`.

## Goals / Non-Goals

**Goals:** the whole tenancy on a computer's screen with little scrolling.
**Non-Goals:** what the cards show or offer; the phone.

## Decisions

1. **One order in the DOM, that of the phone.** The cards are a grid from `lg`: the details, the occupants and the lease in the first column's rows, and one box with the rent, the fees, the invoice and the deposit in the second column, spanning the rows, the last of which takes the free space. So the reading and focus order is the same at every width, without CSS `order`. This is why the invoice stays above the deposit.
2. **The actions are rendered in two places**, in the header from `lg` and in the card below it, and CSS shows one. The title keeps its width, and the actions wrap beside it when an ending adds more.
3. **A vacant flat keeps the 720 px column**: there is one prompt and the list of earlier tenancies.

## Risks / Trade-offs

- [A test or a screen reader finds an action twice] → the hidden copy is `display: none`, which neither sees by role.
