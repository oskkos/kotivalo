## Why

Over 50 feature pull requests were merged in December 2026, and nothing in the app, the guide or by email tells a user what changed (#374). A user should find out when a feature is released, without being interrupted, and no feature should be released without someone deciding whether to tell about it.

## What Changes

- **A page *Mitä uutta*** (sv *Nyheter*, en *What's new*) at `/account/whats-new`: the newest first, under the month. A **big** entry has a title, one or two sentences, the Plus mark where it applies and a link to its guide page. An **improvement** is one line under *Myös parannettu*.
- **A row on the account page** that opens it, always there, with the newest big entry's title.
- **A dot on *Tili*** in the bottom bar and the side navigation, and on the row, whenever there is a big entry the user hasn't seen and can use. An entry of a Plus feature counts only for a user with Plus or with a flat someone's Plus covers. There is no waiting time between entries, improvements never light it, and opening the page clears it.
- A new account starts without a dot. The accounts that exist at the release get one for December's entries.
- **The entries are written with the feature,** not generated from commits: an ordered list in the code and texts in the messages, so an entry is released in the same deploy as its feature.
- **Every OpenSpec proposal gets a section *What's new*** with the size (`big`, `improvement` or `none` with a reason) and the Finnish text, approved with the proposal. `openspec/config.yaml` and CLAUDE.md ask for it.
- **A check in CI,** `pnpm news:check`, fails when the section is missing or an archived change's entry isn't in the list as approved.
- The first entries: 9 big ones and 10 improvements from December 2026 (texts in design.md, to approve with this proposal).

## What's new

**Size:** none: the page can't usefully announce itself, and its row and dot are what the user notices

## Capabilities

### New Capabilities
- `whats-new`: the page, the row and the dot, what counts as seen, the entries, and the check that every proposal says what is new.

### Modified Capabilities
- `account`: "The account page" has the row between the profile and the *Kotivalo Plus* card.
- `navigation`: "The side navigation on wide screens" marks Account as current on `/account/whats-new` too.
- `plus`: "The Plus mark in the app" is also shown on the page's entries of Plus features.
- `privacy`: "The privacy notice" names the newest entry the user has seen.
- `data-export`: the account file has the newest entry the user has seen.

## Impact

- **Tables:** `user` gets a nullable column `whats_new_seen` (the id of the newest entry seen). No new table. The previous deploy works with the column there.
- **Code:** new `src/features/whats-new/` (the entries, the rule for the dot, the page, the row, a server function); `getSignedInUser` says whether there is news; `SignedInFrame`, `BottomNav`, `SideNav`, the account page and `sectionFor`; the first name's save and the account's deletion in `user.repository.server.ts`; the data export.
- **Performance:** no query is added to a page load except when only Plus entries are unseen; then one.
- **UI:** the new page, the account page and both navigations. The Design canvas has no board for these; they follow `Tili` and `Alapalkki`.
- **Tooling:** `scripts/check-news.ts`, `scripts/news/`, `pnpm news:check` in CI's `traceability` job, `openspec/config.yaml`, CLAUDE.md and the `pr-reviewer` agent.
- **Test hook:** `POST /api/test/whats-new`, closed in production as the others.
- **Privacy:** a new kind of personal data: the privacy notice with its date and the record of processing. What users agree to doesn't change, so `TERMS_VERSION` stays.
- **Messages:** the page's texts and the entries in Finnish, Swedish and English. No new term in the term bank.
- **Guide:** a part in `aloitus.mdx` and its translations.
