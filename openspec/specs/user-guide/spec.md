# user-guide Specification

## Purpose
The user guide for landlords (#67): MDX pages in Finnish, Swedish and English in `docs/guide/` that cite the requirements they describe with hashes of their text, UI names taken from the app's messages in the page's language, no words the term bank avoids, screenshots captured from the built app by Playwright in each language, the drift check `pnpm guide:check`, and the Starlight site published at `ohje.kotivalo.app`, with `hjalp.kotivalo.app` and `guide.kotivalo.app` leading to the Swedish and English pages.
## Requirements
### Requirement: Guide pages cite their requirements
Every page of the user guide in every language (`docs/guide/src/content/docs/**/*.mdx`: Finnish at the root, Swedish under `sv/` and English under `en/`) SHALL list in its frontmatter, under `requirements`, the spec requirements it describes, each with its capability, its name and a hash of its text. The hash SHALL be the first 12 hexadecimal digits of the SHA-256 of the requirement's block (its heading line through its last scenario) with every run of whitespace turned into one space and the ends trimmed. `pnpm guide:check` SHALL report each cited requirement whose hash differs from the current one as stale, and each cited requirement that no longer exists as unknown, and each cited hash that is not a quoted string of 12 hexadecimal digits as a bad hash, because YAML reads an unquoted hash made of digits as a number, and SHALL exit with a failure when it reports any of these.

A cited hash SHALL also count as current when it matches the requirement as an active change (`openspec/changes/<change>/`, not archived) adds or modifies it, so a change can update its guide pages before it is archived. A citation of the main text of a requirement that an active change renames, removes or modifies SHALL be reported as pending, naming the text to cite, and SHALL NOT fail the check until the change is archived. A stale citation's report SHALL name the hash to cite, the active change's when there is one. The hashes SHALL be computed by the same code that `pnpm guide:check` and the `generate-user-guides` skill use.

**No Playwright test:** the check reads committed files in Node and runs no app; its scenarios are covered by Vitest on the check's functions.

#### Scenario: A page with current hashes
- **WHEN** `kirjautuminen.mdx` cites `authentication` "Sign in with an emailed code" with the hash of its current text
- **THEN** `pnpm guide:check` reports nothing for that page and exits successfully

#### Scenario: A changed requirement
- **WHEN** the scenario "The code step shows the support address" of `support` "Help when the sign-in code does not arrive" is reworded in the main spec, and `kirjautuminen.mdx` still cites the old hash
- **THEN** `pnpm guide:check` reports `kirjautuminen.mdx` as stale for that requirement and fails

#### Scenario: A hash read as a number
- **WHEN** `kirjautuminen.mdx` cites a requirement with the hash `123456789012` without quotes
- **THEN** `pnpm guide:check` reports it as a bad hash and fails

#### Scenario: A citation an active change makes obsolete
- **WHEN** an active change modifies `support` "Help and support on the account page", and `aloitus.mdx` still cites the hash of the main spec's text
- **THEN** `pnpm guide:check` reports the citation as pending with the changed text's hash and exits successfully; once the change is archived, the citation is stale and the check fails

#### Scenario: A stale citation names the hash to cite
- **WHEN** a page cites a hash that matches neither the main spec's text nor an active change's text of a requirement
- **THEN** the stale report names the active change's hash, or the main spec's hash when no change modifies the requirement

#### Scenario: Whitespace alone is not a change
- **WHEN** a requirement's text is rewrapped onto more lines, with the same words
- **THEN** its hash stays the same and no page is reported

#### Scenario: A renamed requirement
- **WHEN** a page cites `tenancies` "Ending a lease", a name the main spec once had, and the main spec no longer has a requirement with that name
- **THEN** `pnpm guide:check` reports the citation as unknown and fails

#### Scenario: A hash from an active change
- **WHEN** an active change modifies `deposits` "Recording a deposit return", and `vakuus.mdx` cites the hash of the modified text
- **THEN** `pnpm guide:check` counts the citation as current, while the main spec still has the old text

#### Scenario: A stale translation
- **WHEN** the requirement `authentication` "Sign in with an emailed code" is reworded, and `aloitus.mdx` and `en/aloitus.mdx` cite its new hash while `sv/aloitus.mdx` still cites the old one
- **THEN** `pnpm guide:check` reports `sv/aloitus.mdx` as stale for that requirement and fails

### Requirement: User-facing requirements covered by the guide
Every requirement in the main specs (`openspec/specs/`) SHALL either be cited by at least one guide page or be listed in `docs/guide/not-in-guide.json` with a reason: a limit, an access check, logging or another behaviour a user can't act on. `pnpm guide:check` SHALL report and fail on:
- a requirement that is neither cited nor listed
- a listed requirement without a reason
- a listed requirement that no longer exists
- a requirement that is both cited and listed

A requirement that an active change adds SHALL be reported as pending and SHALL NOT fail the check until the change is archived. A requirement that an active change removes SHALL NOT be reported as uncovered, and one that it renames SHALL be checked under its new name with its heading rewritten as the archive writes it, so a page that cites the change's text passes both before and after the archive.

**No Playwright test:** the check reads committed files in Node and runs no app; its scenarios are covered by Vitest on the check's functions.

#### Scenario: An uncovered requirement
- **WHEN** the main spec `documents` has "The documents page", and no page cites it and `not-in-guide.json` does not list it
- **THEN** `pnpm guide:check` reports it as uncovered and fails

#### Scenario: A requirement left out with a reason
- **WHEN** `not-in-guide.json` lists `authentication` "Limiting code requests" with the reason "A limit; the user sees only its error message."
- **THEN** `pnpm guide:check` does not report it

#### Scenario: A left-out requirement without a reason
- **WHEN** `not-in-guide.json` lists `error-reporting` "Showing a reference with an unexpected error" with an empty reason
- **THEN** `pnpm guide:check` reports the missing reason and fails

#### Scenario: A left-out requirement that no longer exists
- **WHEN** `not-in-guide.json` lists a requirement that no main spec has
- **THEN** `pnpm guide:check` reports it as unknown and fails

#### Scenario: Cited and left out
- **WHEN** a requirement is cited by `asunnot.mdx` and also listed in `not-in-guide.json`
- **THEN** `pnpm guide:check` reports the contradiction and fails

#### Scenario: A requirement added by an active change
- **WHEN** an active change adds the requirement "Statistics of the year", and no page cites it
- **THEN** `pnpm guide:check` reports it as pending and exits successfully

#### Scenario: A requirement renamed by an active change
- **WHEN** an active change renames `authentication` "Limiting code requests" to "Limiting sign-in codes", and a page cites the new name with the hash `pnpm guide:hash` prints for it
- **THEN** `pnpm guide:check` reports nothing for the old name and exits successfully, and still does after the change is archived

#### Scenario: A requirement removed by an active change
- **WHEN** an active change removes `authentication` "Limiting code requests", and no page cites it
- **THEN** `pnpm guide:check` does not report it as uncovered

### Requirement: UI names in the guide come from the messages
A guide page SHALL name the app's buttons, fields, headings and menus with `<Ui key="…" />`, which the site's build SHALL render as the message `key` from `messages/<language>.json` in the page's language, marked as a UI name. The build SHALL fail when:
- the key is not in the messages
- the message has variables or plural forms, because a UI name in the guide is one fixed text

`pnpm guide:check` SHALL report the same failures from each page's text against the messages of the page's language, without a build, so a renamed or removed message key fails the required checks.

**No Playwright test:** the name is resolved at the site's build time; the resolver is a pure function covered by Vitest.

#### Scenario: A button name in Finnish
- **WHEN** a Finnish page has `<Ui key="account_title" />`
- **THEN** the built page shows `Tili`

#### Scenario: A button name in Swedish and English
- **WHEN** `sv/aloitus.mdx` and `en/aloitus.mdx` have `<Ui key="account_title" />`
- **THEN** the built Swedish page shows `Konto` and the English page shows `Account`

#### Scenario: An unknown key
- **WHEN** a page has `<Ui key="account_titel" />`
- **THEN** the site's build fails and names the page and the key

#### Scenario: A message with a variable
- **WHEN** a page has `<Ui key="year_summary_empty_title" />`, whose Finnish text is `Ei omistusosuutta vuonna {year}`
- **THEN** the site's build fails and names the key and its variable

#### Scenario: An unknown key in the drift check
- **WHEN** a page has `<Ui key="account_titel" />`, a key that `messages/fi.json` doesn't have
- **THEN** `pnpm guide:check` reports the page and the key and fails, without building the site

### Requirement: Screenshots in the guide
A guide page SHALL show a screenshot with `<Shot id="…" alt="…" />`, which the site's build SHALL render as the image `<language>/<id>.png` that the capture scripts saved for the page's language, with the given alternative text. Screenshots SHALL be captured from the built app at 390 × 844 with the demo data in every language of the guide, the app shown in that language, and SHALL NOT be committed. A screenshot id SHALL be saved by one capture step only in each language: the capture SHALL fail when two steps save the same id for the same language. In a strict build (`GUIDE_STRICT=1`, as in CI) a missing screenshot SHALL fail the build. In a local build it SHALL be shown as a placeholder with its id.

**No Playwright test:** the screenshot is resolved at the site's build time, and the capture scripts are themselves Playwright runs; the resolver and the duplicate check are pure functions covered by Vitest.

#### Scenario: A captured screenshot
- **WHEN** a Finnish page has `<Shot id="flat-form-filled" alt="Täytetty asuntolomake" />`, and the capture saved `fi/flat-form-filled.png`
- **THEN** the built page shows that image with the alternative text `Täytetty asuntolomake`

#### Scenario: A screenshot in Swedish
- **WHEN** `sv/asunnot.mdx` has `<Shot id="flat-form-filled" alt="Ifyllt bostadsformulär" />`
- **THEN** the built page shows `sv/flat-form-filled.png`, a screenshot of the form with the app in Swedish, and not the Finnish one

#### Scenario: A missing screenshot in CI
- **WHEN** a page has `<Shot id="flat-form-filed" />` and no capture saved `fi/flat-form-filed.png`, and the build runs with `GUIDE_STRICT=1`
- **THEN** the build fails and names the page and the id

#### Scenario: A missing screenshot locally
- **WHEN** the same page is built without `GUIDE_STRICT`
- **THEN** the page shows a placeholder naming `flat-form-filed`

#### Scenario: The same id saved twice
- **WHEN** two capture steps save the id `flat-list`
- **THEN** the capture fails and names both scripts

### Requirement: The guide in Swedish and English
Every Finnish page of the guide SHALL have a Swedish page under `sv/` and an English page under `en/` with the same file name, so the site's language menu moves between the versions of one page. A translated page SHALL cite the same requirements (capability and name) as its Finnish page. The site title, the sidebar's group labels and the front page's label SHALL be in the page's language. `pnpm guide:check` SHALL report and fail on:
- a Finnish page without its Swedish or English page
- a Swedish or English page without a Finnish page
- a translated page whose cited requirements differ from its Finnish page's, naming the requirements one has and the other lacks

**No Playwright test:** the check reads committed files in Node, and the sidebar is built at the site's build time; the check, the site title and the sidebar's labels are pure functions or values covered by Vitest.

#### Scenario: A missing translation
- **WHEN** `vakuus.mdx` and `sv/vakuus.mdx` exist but `en/vakuus.mdx` doesn't
- **THEN** `pnpm guide:check` reports `en/vakuus.mdx` as missing and fails

#### Scenario: A translation without a Finnish page
- **WHEN** `en/statistics.mdx` exists and `statistics.mdx` doesn't
- **THEN** `pnpm guide:check` reports `en/statistics.mdx` as having no Finnish page and fails

#### Scenario: A translation citing other requirements
- **WHEN** `vakuus.mdx` cites `deposits` "Recording a deposit return" and `sv/vakuus.mdx` doesn't
- **THEN** `pnpm guide:check` reports that `sv/vakuus.mdx` lacks that requirement and fails, even though every hash `sv/vakuus.mdx` cites is current

#### Scenario: The sidebar in Swedish
- **WHEN** the sidebar is built for Swedish
- **THEN** its groups are labelled in Swedish, and the front page's item is labelled in Swedish instead of _Etusivu_

#### Scenario: The site title in Swedish and English
- **WHEN** a Swedish or English page is built
- **THEN** its site title and the title in its browser tab end in _Kotivalo – Bruksanvisning_ or _Kotivalo – User guide_, not _Kotivalo – Käyttöohje_

### Requirement: Avoided words in the guide
A guide page SHALL NOT use a word that the term bank (`i18n/terms.json`) lists in `avoid` for a term in the page's language. `pnpm guide:check` SHALL report each such word with the page, the term and the word to use instead, and fail. The page's prose, its frontmatter `title` and `description` and the `alt` texts of its `<Shot>` tags SHALL be checked, because readers see them. The rest of the frontmatter (the `requirements` list) and the `<Ui>` tags SHALL NOT be checked, because UI names come from the messages, which the term bank already checks.

**No Playwright test:** the check reads committed files in Node and runs no app; its scenarios are covered by Vitest on the check's functions.

#### Scenario: An avoided Swedish word
- **WHEN** `sv/vakuus.mdx` says _depositionen_, and the term `deposit` lists `deposition\p{L}*` as avoided in Swedish with the term _hyresgaranti_
- **THEN** `pnpm guide:check` reports `sv/vakuus.mdx`, _depositionen_ and _hyresgaranti_, and fails

#### Scenario: An avoided word in a title or a screenshot's text
- **WHEN** `sv/vakuus.mdx` has `title: Depositionen` or `<Shot id="deposit-reminder" alt="Depositionen saknas" />`
- **THEN** `pnpm guide:check` reports `sv/vakuus.mdx` and _Depositionen_, and fails

#### Scenario: An avoided word in another language
- **WHEN** `vakuus.mdx`, a Finnish page, says _depositionen_
- **THEN** `pnpm guide:check` doesn't report it, because the word is avoided in Swedish only

#### Scenario: An avoided English word with its exception
- **WHEN** `en/asunnot.mdx` says _apartment number_, and the term `property` avoids `apartments?(?! numbers?)` in English
- **THEN** `pnpm guide:check` doesn't report it, while _apartment_ alone would be reported

### Requirement: Guide addresses in Swedish and English
`guide.kotivalo.app` SHALL redirect to the English guide and `hjalp.kotivalo.app` to the Swedish guide, with a temporary redirect (302) that keeps the rest of the path and the query, leaving out a language folder (`/sv/` or `/en/`) the path already starts with, so a path copied from the guide doesn't get the folder twice: `https://guide.kotivalo.app/<path>?<query>` to `https://ohje.kotivalo.app/en/<path>?<query>`, and `https://hjalp.kotivalo.app/<path>?<query>` to `https://ohje.kotivalo.app/sv/<path>?<query>`. They SHALL be served by a Worker of their own that only redirects, so the guide's Worker stays static files only. A request to any other host SHALL get 404. The guide's Finnish address stays `ohje.kotivalo.app`, and the account page's guide link stays as the support spec states it.

**No Playwright test:** the addresses are production custom domains that a local build doesn't serve; the redirect is a pure function of the request's address, covered by Vitest.

#### Scenario: The English address
- **WHEN** a browser opens `https://guide.kotivalo.app/`
- **THEN** it is redirected with 302 to `https://ohje.kotivalo.app/en/`

#### Scenario: The Swedish address with a page
- **WHEN** a browser opens `https://hjalp.kotivalo.app/vakuus/?x=1`
- **THEN** it is redirected with 302 to `https://ohje.kotivalo.app/sv/vakuus/?x=1`

#### Scenario: A path that already has the language
- **WHEN** a browser opens `https://guide.kotivalo.app/en/vakuus/`
- **THEN** it is redirected with 302 to `https://ohje.kotivalo.app/en/vakuus/`, not to `/en/en/vakuus/`

#### Scenario: Another host
- **WHEN** the redirect Worker gets a request for `https://kotivalo-guide-redirect.workers.dev/`
- **THEN** it responds 404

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

