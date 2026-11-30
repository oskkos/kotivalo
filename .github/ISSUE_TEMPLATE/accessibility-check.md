---
name: Accessibility check
about: The manual keyboard and screen reader check, once when a milestone closes
title: 'Accessibility check: <milestone>'
labels: accessibility
---

The automated checks (the contrast unit tests and axe, `pnpm test:e2e e2e/accessibility.spec.ts`) can't tell how a page is read aloud, in which order focus moves or whether a dialog traps it. Walk each flow below three ways and tick what holds. Write what doesn't as a comment, with the flow, the way and the screen.

Ways:

- **Keyboard:** desktop browser, no mouse (Tab, Shift+Tab, Enter, Space, Escape, arrow keys)
- **TalkBack:** Android, Chrome
- **VoiceOver:** iOS, Safari

Milestone: <!-- name and date -->
App version: <!-- commit or date of the deploy -->

## What to look for

For every flow and way:

- [ ] Focus order follows the reading order
- [ ] The focus is visible
- [ ] Every control is read aloud with a name and its role (a button, a link, a checkbox that is checked or not)
- [ ] A dialog or sheet takes the focus when it opens, keeps it inside, and gives it back to what opened it when it closes
- [ ] An error is announced when it appears, and says which field it is about

## Flows

|                                                  | Keyboard | TalkBack | VoiceOver |
| ------------------------------------------------ | -------- | -------- | --------- |
| Sign in with an emailed code                     | [ ]      | [ ]      | [ ]       |
| Add a flat                                       | [ ]      | [ ]      | [ ]       |
| Add a tenant                                     | [ ]      | [ ]      | [ ]       |
| Record a rent payment                            | [ ]      | [ ]      | [ ]       |
| Log an entry with a receipt                      | [ ]      | [ ]      | [ ]       |
| Read the year summary and copy a value           | [ ]      | [ ]      | [ ]       |
| Change the language and the appearance           | [ ]      | [ ]      | [ ]       |

## Findings

<!-- One line each: flow, way, what happened, what was expected. Open an issue labelled `accessibility` for each one that needs a fix. -->
