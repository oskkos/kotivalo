## Context

Features land several times a week and are deployed at the merge. What a user could learn of them is in the guide, which is updated in the same pull request but doesn't say what is new. #374 holds what was agreed with the user: a page in the app, a row on the account page, a dot on *Tili*, texts written with the feature, and a check in CI so that nobody has to remember.

What the change touches:
- `getSignedInUser` (`features/authentication/functions.ts`) runs in `beforeLoad` of `_authed.tsx` and `/` on every navigation. The session's user is read from the database with the fields listed in `platform/auth.server.ts` (`additionalFields`).
- `SideNav` is drawn by `SignedInFrame`; `BottomNav` by each page, inside that frame.
- `/` makes about 34 D1 queries of the 50 a Worker invocation may make, and `src/routes/index.server.test.ts` keeps it at 40.
- `openspec archive` moves a change to `openspec/changes/archive/<date>-<name>/`; the archive is a pull request's last commit, and the `traceability` job blocks a finished change that isn't archived.

## Goals / Non-Goals

**Goals:**
- An entry goes out in the same deploy as its feature, in three languages.
- Forgetting is impossible for a change with a proposal: CI fails.
- No cost for a page load in the usual case.

**Non-Goals:**
- An email newsletter, a dialog on signing in, or anything on the flats list.
- Hints inside a feature's own page: a feature's own proposal can have one.
- Marking single entries as read, or showing which entries on the page are new.
- Checking pull requests without an OpenSpec change: they are mostly fixes, and an entry can be added by hand.
- The homeowner view's dot for things to do (#334).

## Decisions

### 1. A page in the app, not in the guide

The guide is a separate site: an installed app would send the user out, and the guide knows neither the user's plan nor what they have seen. The guide keeps the details behind each entry's link. The address is `/account/whats-new`, a page under the account page with a back button, like `/account/email`; `sectionFor` marks Account for it.

### 2. The list is data, the texts are messages

`features/whats-new/entries.ts` has `ENTRIES`, newest first: `{ id, month, size, plus, guide }`, where `guide` is the page's name in the guide (the same in all languages) and only for a big entry. It imports nothing, so the check's script can load it in Node. `features/whats-new/texts.ts` maps each id to its message functions, typed as a record over the ids, so an entry without texts doesn't compile. The keys are `whats_new_<id>_title` and `whats_new_<id>_text` with `_` for `-`; a unit test compares the map with the keys, because the check reads the Finnish texts from `messages/fi.json` by key.

- **Alternative:** Markdown files per entry. Rejected: a second way to translate, outside the message tests and the term bank's checks.
- **Alternative:** made from commits or pull request titles. Rejected: they speak to developers, and most aren't worth telling.
- An entry has a month and no day: the day of the merge isn't known when the text is written. The order is the list's, so nothing depends on the month being exact.
- A link goes to a guide page, not to a heading: headings, and so their anchors, differ by language.

### 3. What is seen is one id on the user

`user.whats_new_seen`, nullable text: the id of the newest entry seen. Unseen are the entries above it in the list. Null (an account older than the page) and an id that isn't in the list any more both mean that everything is unseen.

- **Alternative:** a time. Rejected: an entry has no exact time, and two pull requests can merge in another order than they were written.
- **Alternative:** a row per user and entry. Rejected: nothing needs single entries.
- A new entry goes on top of the list, also after a rebase: one that lands below an entry already seen would never light the dot. CLAUDE.md says so.

### 4. The rule for the dot is pure, and asks for the plan only when needed

`unseenBig(entries, seen)` returns whether there is an unseen big entry that everyone can use, else whether there is one for Plus only, else none. `getSignedInUser` calls it with the session's user, so the usual case costs no query. Only for "Plus only" does it ask `planRepository.usesPlus(userId)`: one query that says whether the user has Plus or access to a covered flat. The result is `hasNews` on the signed-in user. In the demo it is always false, because opening the page can't be saved there.

`SignedInFrame` gives `hasNews` to a small React context in `components/`, which `SideNav`, `BottomNav` and the row read. `BottomNav` is drawn by every main page, so passing it as a prop would touch them all.

- **Alternative:** computing it in the browser from the seen id. Rejected: the browser doesn't know about covered flats, and the list would be in every page's bundle.

### 5. Marking as seen is a POST from the opened page

The page calls `markWhatsNewSeen({ id })` with the newest id it shows, in an effect, and then invalidates the router, so the dot goes away everywhere. Not in the loader: a loader can run for a preload, and a GET may not change the user (`platform/shared-session.server.ts` shares one session read per GET).

The server writes only when the given id is newer than the stored one in its own list. An id it doesn't know, from a newer or much older release, is ignored without an error. It logs `whats_new.seen` with the entry's id when it writes. The page doesn't call it when there is nothing newer, nor in the demo. A failed call is logged by the browser and shown nowhere.

### 6. A new account starts at the newest entry

`setFirstName`, which already accepts the terms with the first name, also stores the newest id. Nobody sees the navigation before it. December's entries light the dot for the accounts that exist at the release, which is the point of having them.

### 7. How the dot looks

A 10 px dot in `accent.main` (yellow) with a 2 px ring in `text.primary`, at the icon's upper right corner. Yellow alone is under 2:1 on white, so the ring carries the contrast; the pair goes in `theme.test.ts`. Account's accessible name becomes for example *Tili, uutta* through visually hidden text, so a test that finds the link by its exact name *Tili* still works for an account without news.

### 8. The check reads the proposals

`scripts/check-news.ts` reads `proposal.md` of the active changes and of those archived from 2027-01-01, and gives them with `ENTRIES`, the Finnish messages and today to the pure `checkNews()` in `scripts/news/check.ts`. The problems and the pending ones are told apart as in the traceability check: the section itself always blocks, its entry blocks once the change is archived.

- **A text changed later** (a wording fix in `messages/fi.json`) makes the check fail until the archived proposal's text is changed too. The failure says so. **Alternative:** comparing only while the change is active. Rejected: CI's last run before a merge is on the archived change, so the comparison could be skipped without anyone noticing.
- **After 12 months** an archived change needs no entry, so the list can be cut. The check depends on the day only in the direction of passing.
- This change says `none`, so it also tries that branch on itself.
- **Whether the size is right** can't be checked by a script. It is decided with the proposal, and the `pr-reviewer` agent compares the section with what the pull request does.

### 9. The first entries

December 2026, newest first. The Finnish texts to approve; Swedish and English follow with the `translate` skill. Each is checked against the app while implementing.

| Id | Size | Plus | Guide page | Title | Text |
| --- | --- | --- | --- | --- | --- |
| `rent-increase` | big | – | vuokrankorotus | Ehdotus vuokrankorotuksesta | Tallenna sopimuksen korotusehto, niin Kotivalo ehdottaa uutta vuokraa ja näyttää laskelman. Sinä päätät summan. |
| `several-tenants` | improvement | – | | | Vuokrasuhteella voi olla useampi vuokralainen, ja sen voi tallentaa ennen sopimuksen tekoa. |
| `attention` | big | – | asunnot | Vaatii huomiota | Asuntolista kokoaa hoidettavat asiat: puuttuvat vuokrat, palauttamattomat vakuudet ja päättyvät vuokrasuhteet. |
| `wide-screens` | improvement | – | | | Kotivalo käyttää tietokoneen leveän näytön paremmin hyödyksi. |
| `tax-help` | big | – | kysy-verotuksesta | Kysy verotuksesta | Vastauksia vuokranantajan verokysymyksiin Verohallinnon ohjeista, lainausten ja linkkien kera. Omat kysymykset kuuluvat Kotivalo Plussaan. |
| `building-info` | improvement | – | | | Huoltoyhtiön ja isännöitsijän yhteystiedot saa talteen asunnon tietoihin. |
| `housing-company-papers` | big | Plus | dokumentit | Taloyhtiön paperit luetaan puolestasi | Lisää taloyhtiön paperi, niin saat tiivistelmän ja päivämäärät. Vastikelaskusta saat myös ehdotukset vastikkeiden muutoksista. |
| `receipt-reading` | big | Plus | tulot-ja-menot | Kuitti täyttää kirjauksen | Ota kuitista kuva, niin summa, päivä ja kategoria täyttyvät. Tarkista ja tallenna. |
| `ledger` | big | – | tulot-ja-kulut-kuukausittain | Tulot ja kulut kuukausittain | Asunnon vuokrat, vastikkeet ja kirjaukset yhdellä sivulla. |
| `year-rent-paid` | improvement | – | | | Vuoden vuokrat voi merkitä maksetuiksi kerralla. |
| `remove-tenancy` | improvement | – | | | Erehdyksessä lisätyn vuokrasuhteen voi poistaa. |
| `rent-invoice` | big | Plus | vuokralasku | Vuokralasku PDF:nä | Viitenumero ja viivakoodi valmiina vuokralaiselle annettavaksi. |
| `statistics` | big | Plus | tilasto | Tilasto | Nettotulos, käyttöaste sekä vuokran ja vastikkeiden kehitys. |
| `email-and-install` | improvement | – | | | Sähköpostiosoitteen voi vaihtaa, ja Kotivalo tarjoaa asennusta puhelimeen. |
| `recording-rights` | improvement | – | | | Omistaja voi antaa jäsenelle kirjausoikeuden. |
| `change-history` | improvement | Plus | | | Muutoshistoria näyttää, kuka muutti ja mitä. |
| `reminders` | big | Plus | muistutukset | Muistutukset | Sähköposti tai ilmoitus, kun vuokra on myöhässä, vuokrasuhde päättyy tai vakuus on palauttamatta. |
| `improvement-deduction` | improvement | – | | | Perusparannuksen voi vähentää tasapoistoina 10 vuoden aikana. |
| `one-off-months` | improvement | – | | | Yhden kuukauden vuokran tai vastikkeen voi muuttaa. |

## Risks / Trade-offs

- [The dot is on most of the time when features land every few days] → agreed with the user: it lights for every big entry. Improvements don't light it, and `big` is a decision made with each proposal.
- [Everything gets the size `big`] → the proposal's reader sees it before anything is built; the reviewer agent questions it.
- [Two open pull requests both add an entry on top] → a merge conflict in one list, solved by keeping both with the later one on top.
- [An entry goes live and its deploy is rolled back] → the entry goes with it. A user who saw it has an id the older release doesn't know, so there everything counts as unseen until the feature is back. Harmless and short.
- [A Playwright test that depends on the real list breaks when entries change] → the tests of the rule use lists of their own in Vitest; Playwright sets what is seen through the test hook and picks its entries from the list by what they are, never by name. It needs a big entry for everyone, a big Plus entry and a month with both a big entry and an improvement.

## Migration Plan

One nullable column, added before the new code is live; the previous version doesn't read it. A rollback needs nothing.

## Open Questions

- The Swedish and English texts are unchecked by a fluent speaker, as elsewhere.
