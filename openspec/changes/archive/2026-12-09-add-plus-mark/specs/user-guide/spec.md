## ADDED Requirements

### Requirement: Plus features are marked in the guide
The guide SHALL mark what comes with Kotivalo Plus with the app's Plus mark ("The Plus mark in the app"), in every language:
- In running text, a `<Plus />` component SHALL show the mark and the word Plus as a link to the *Kotivalo Plus ja ilmaisversio* page in the page's language, with the accessible name *Kotivalo Plus* from the messages of the page's language. It SHALL stand after a heading or at the start of a paragraph about a Plus feature or a free tier limit.
- In the sidebar, a page about a feature only Plus gives SHALL carry a Plus badge with the mark, set in its frontmatter (`sidebar.badge`). The *Kotivalo Plus ja ilmaisversio* page presents Plus and SHALL NOT carry the badge.

`pnpm guide:check` SHALL report and fail on:
- a page that cites a `plus` or `reminders` requirement and has no `<Plus />`
- a page that links to the *Kotivalo Plus ja ilmaisversio* page with a Markdown link instead of `<Plus />`

The *Kotivalo Plus ja ilmaisversio* page itself and the front page's list of pages SHALL be exempt from both.

**No Playwright test:** the guide is a static site outside the app, and the check reads committed files in Node; its scenarios are covered by Vitest on the check's functions and on the component's link and name.

#### Scenario: A reminders page without the mark
- **WHEN** `sv/muistutukset.mdx` cites `reminders` "Turning email reminders on and off" and has no `<Plus />`
- **THEN** `pnpm guide:check` reports `sv/muistutukset.mdx` as missing the Plus mark and fails

#### Scenario: A marked page passes
- **WHEN** `muistutukset.mdx` cites `reminders` "Turning email reminders on and off" and has a paragraph starting with `<Plus />`
- **THEN** `pnpm guide:check` reports nothing about the Plus mark for that page

#### Scenario: A Markdown link to the Plus page
- **WHEN** `dokumentit.mdx` says "(katso [Kotivalo Plus ja ilmaisversio](/kotivalo-plus/))"
- **THEN** `pnpm guide:check` reports the link and asks for `<Plus />` in its place, and fails

#### Scenario: The Plus page and the front page are exempt
- **WHEN** `kotivalo-plus.mdx` cites `plus` "Storage quota by plan" without `<Plus />`, and `index.mdx` lists the page with a Markdown link
- **THEN** `pnpm guide:check` reports nothing about the Plus mark for either page

#### Scenario: The mark links in the page's language
- **WHEN** `<Plus />` is rendered on `en/dokumentit.mdx`
- **THEN** it links to `/en/kotivalo-plus/` and its accessible name is *Kotivalo Plus* from the English messages

#### Scenario: The sidebar marks a Plus-only page
- **WHEN** the guide is built
- **THEN** *Muistutukset sähköpostiin* has the Plus badge in the sidebar in Finnish, Swedish and English, and *Kotivalo Plus ja ilmaisversio* doesn't
