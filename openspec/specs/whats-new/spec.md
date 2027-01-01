# whats-new Specification

## Purpose
Telling a user what is new in the app without interrupting them: a page of the entries by month, a row for it on the account page, and a dot on Account while there is an unseen big entry the user can use. What the user has seen is kept on the account. Every OpenSpec proposal says whether its change is something to tell, which CI checks.
## Requirements
### Requirement: The page of what is new
A signed-in user SHALL have a page *Mitä uutta* (sv *Nyheter*, en *What's new*) at `/account/whats-new`, with a back button to `/account`. It SHALL list the entries of what is new in the app, the newest first, under a heading for each month (for example *Joulukuu 2026*). It SHALL NOT give a day for an entry.

Under a month the big entries SHALL come first, each with its title, its text, the Plus mark when the feature comes with Kotivalo Plus, and a link to its page in the user guide in the user's language, which opens in a new tab. The month's improvements SHALL follow under *Myös parannettu*, each as one line, with the Plus mark when it comes with Kotivalo Plus. A month without improvements SHALL NOT have that heading. Every user SHALL see the same entries, with Plus or without it.

#### Scenario: Reading what is new
- **WHEN** Annika opens `/account/whats-new` in Finnish
- **THEN** the page has the heading *Mitä uutta* and, under a month's heading, big entries with a title and a text, and its improvements under *Myös parannettu*

#### Scenario: An entry leads to the guide
- **WHEN** Annika, using the app in Swedish, opens `/account/whats-new`
- **THEN** a big entry's link leads to its page under `https://ohje.kotivalo.app/sv/`

#### Scenario: The months are in order
- **WHEN** the list has, from newest to oldest, a big entry of January 2027, an improvement of December 2026 and a big entry of December 2026
- **THEN** the page shows *Tammikuu 2027* with its entry and no *Myös parannettu*, and then *Joulukuu 2026* with the big entry first and the improvement under *Myös parannettu*

#### Scenario: Going back to the account page
- **WHEN** Annika selects the back button on `/account/whats-new`
- **THEN** she is on `/account`

### Requirement: What is new on the account page
The account page SHALL have a row *Mitä uutta* that opens `/account/whats-new`. The row SHALL show the title of the newest big entry. It SHALL be there whether or not the user has seen everything, and SHALL show the dot of "The dot for what is new" when that is shown.

#### Scenario: Opening what is new from the account page
- **WHEN** Annika selects *Mitä uutta* on `/account`
- **THEN** `/account/whats-new` opens

#### Scenario: The row names the newest big entry
- **WHEN** the newest entry is an improvement and the newest big entry is *Tilasto*
- **THEN** the row shows *Tilasto*

### Requirement: The dot for what is new
Account in the bottom navigation bar and in the side navigation SHALL show a dot when there is a big entry newer than the newest entry the user has seen, and the user can use its feature. A feature that comes with Kotivalo Plus SHALL count as usable only for a user who has Plus or has access to a flat someone's Plus covers. An improvement SHALL NOT light the dot. The dot SHALL be shown as soon as such an entry is released, however recently the user opened the page.

An account that has seen no entry, because it is older than the page, SHALL count every entry as unseen, and so SHALL an account whose newest seen entry is no longer in the list. The open demo SHALL NOT show the dot, because it can't save that the page was opened.

The dot SHALL have a contrast of at least 3:1 against what is behind it in both colour schemes, and Account's accessible name SHALL say that there is something new.

#### Scenario: A new big entry lights the dot
- **WHEN** Annika has not seen the newest big entry, which everyone can use, and opens `/` in a window of 390 × 844 px
- **THEN** Account in the bottom bar has the dot, and its accessible name says that there is something new

#### Scenario: The dot in the side navigation
- **WHEN** Annika has not seen the newest big entry, which everyone can use, and opens `/` in a window of 1280 × 800 px
- **THEN** Account in the side navigation has the dot

#### Scenario: An improvement doesn't light the dot
- **WHEN** the only entry newer than the one Annika has seen is an improvement
- **THEN** there is no dot

#### Scenario: A Plus feature for a user without Plus
- **WHEN** the only unseen big entry comes with Kotivalo Plus, and Pekka has no Plus and no flat that anyone's Plus covers
- **THEN** Pekka sees no dot

#### Scenario: A Plus feature on a covered flat
- **WHEN** the only unseen big entry comes with Kotivalo Plus, and Jussi has no Plus but co-owns `Kuusikuja 3 B 12`, which Annika's Plus covers
- **THEN** Jussi sees the dot

#### Scenario: A second big entry on the next day
- **WHEN** Annika opened the page on 2027-01-11 and a new big entry that everyone can use is released on 2027-01-12
- **THEN** she sees the dot on 2027-01-12

#### Scenario: An account older than the page
- **WHEN** Annika's account was made before the page was released, and she has never opened it
- **THEN** every entry is unseen, and she sees the dot

#### Scenario: The seen entry is no longer in the list
- **WHEN** the newest entry Annika has seen has been removed from the list
- **THEN** every entry in the list is unseen

#### Scenario: No dot in the demo
- **WHEN** a visitor opens the demo in the role of Annika
- **THEN** Account has no dot

### Requirement: Opening the page marks what is new as seen
Opening `/account/whats-new` SHALL store the newest entry the page shows as the newest one the user has seen, and the dot SHALL go away on every page without reloading, and on the user's other devices at their next page load. The stored entry SHALL only move forward: a page left open from an earlier release SHALL NOT bring back what a later one marked as seen, and an entry the server doesn't know SHALL be ignored. When it can't be stored, the page SHALL still show the entries, and the dot stays.

#### Scenario: Opening the page clears the dot
- **WHEN** Annika sees the dot, opens `/account/whats-new` and goes back to `/account`
- **THEN** neither Account nor the row has the dot, also after reloading the page

#### Scenario: An old page doesn't bring the dot back
- **WHEN** Annika has seen the newest entry on her phone, and a page of an earlier release open on her laptop marks an older entry as seen
- **THEN** the newest entry stays as the one she has seen

#### Scenario: An unknown entry is ignored
- **WHEN** the browser marks an entry `not-an-entry` as seen
- **THEN** what is stored doesn't change

#### Scenario: The seen entry goes with the account
- **WHEN** Annika deletes her account
- **THEN** the stored account has no newest entry seen

### Requirement: A new account has nothing new
Giving the first display name on the welcome page SHALL store the newest entry as seen, so a new user doesn't see the dot for features that were there when they came.

#### Scenario: A new user has no dot
- **WHEN** a new user signs in, gives the name `Annika` on the welcome page and lands on `/`
- **THEN** Account has no dot, and `/account/whats-new` still lists the entries

#### Scenario: Changing the name marks nothing
- **WHEN** Annika, who has not seen the newest big entry, changes her name to `Anni`
- **THEN** the dot is still shown

### Requirement: The entries of what is new
The entries SHALL be one ordered list in the code, the newest first, each with an id of its own, its month, its size (`big` or `improvement`), whether it comes with Kotivalo Plus and, for a big entry, its page in the user guide. The months SHALL NOT increase down the list. Every entry SHALL have its text, and a big one also its title, in Finnish, Swedish and English in the app's messages. A big entry's guide page SHALL exist.

**No Playwright test:** the list is data in the code; Vitest checks it against the messages and the guide's files.

#### Scenario: Every entry has its texts
- **WHEN** the list has the big entry `rent-increase`
- **THEN** the messages have its title and its text in all three languages, and the page shows those

#### Scenario: An entry's guide page exists
- **WHEN** a big entry names the guide page `vuokrankorotus`
- **THEN** the guide has the page `vuokrankorotus.mdx`

#### Scenario: The list is in order
- **WHEN** an entry of December 2026 is above an entry of January 2027 in the list
- **THEN** the test of the list fails

### Requirement: Every proposal says what is new
The proposal of every OpenSpec change SHALL have a section `## What's new` with a line `**Size:**` that is `big`, `improvement` or `none: <reason>`. For `big` it SHALL also have `**Entry:**` (the entry's id), `**Title:**` and `**Text:**` in Finnish, and for `improvement` `**Entry:**` and `**Text:**`.

`pnpm news:check` SHALL fail, naming the change and what is wrong, when:
- a proposal has no such section, more than one, an unknown size, `none` without a reason, or a missing line
- the change is archived, and its entry is not in the list, or has another size than the proposal, or a Finnish title or text that differs from the proposal's when runs of whitespace are taken as one space

For a change that isn't archived yet, a missing or differing entry SHALL be reported as pending and SHALL NOT fail the check. Changes archived before 2027-01-01 SHALL be left out. An entry SHALL NOT be required any more when its change was archived over 12 months ago, so that old entries can be removed. CI SHALL run the check in a job that is required for merging.

**No Playwright test:** the check reads committed files in Node and runs no app; its scenarios are covered by Vitest on the check's functions.

#### Scenario: A proposal without the section
- **WHEN** the active change `add-x` has a proposal without `## What's new`
- **THEN** `pnpm news:check` names `add-x` and fails

#### Scenario: Nothing to tell needs a reason
- **WHEN** a proposal has `**Size:** none`
- **THEN** the check fails, and with `**Size:** none: only CI changes` it passes

#### Scenario: An entry not made yet
- **WHEN** the active change `add-x` has the size `big` with the entry `x`, and the list has no `x`
- **THEN** the check reports it as pending and passes

#### Scenario: An archived change without its entry
- **WHEN** `2027-01-15-add-x` is archived with the size `big` and the entry `x`, and the list has no `x`
- **THEN** the check names the change and the entry and fails

#### Scenario: A text that differs from the approved one
- **WHEN** the archived proposal's text is `Tallenna sopimuksen korotusehto.` and the Finnish message is `Tallenna korotusehto.`
- **THEN** the check fails and shows both texts

#### Scenario: A change from before the check
- **WHEN** `2026-12-30-add-rent-increase-terms` has no section
- **THEN** the check doesn't report it

#### Scenario: An entry over a year old
- **WHEN** `2027-01-15-add-x` is archived with the entry `x`, the list has no `x`, and the check is run on 2028-01-16
- **THEN** the check doesn't report it

