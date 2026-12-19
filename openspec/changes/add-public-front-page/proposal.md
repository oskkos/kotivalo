## Why

Nothing at `kotivalo.app` tells a visitor or a search engine what Kotivalo is: `/` redirects a visitor who isn't signed in to `/sign-in`, a form titled "Kirjaudu – Kotivalo" with no description, and there is no sitemap. People who follow a link or a search land on a sign-in form, and search engines have no page to rank (#266).

## What Changes

- `/` shows a **public front page** to a visitor who isn't signed in: who Kotivalo is for, what it does, screenshots, the free tier and Kotivalo Plus without a price until Plus can be bought (#185), a link to the user guide, and a clear sign-in button right under the main message, visible on a phone without scrolling. Finnish, Swedish and English, by the language resolution used before sign-in; the language menu of the sign-in page.
- A **signed-in user keeps the flats list at `/`**, with the same checks as every signed-in page (language reset, display name, accepting the terms). The server decides from the session before rendering, so the front page never flashes. Bookmarks, the installed app (`start_url: /`), the navigation and links in emails keep working. The installed app keeps `start_url: /`: a signed-out user opening it (unused for 30 days, or signed out) sees the front page and is one tap from signing in.
- **BREAKING** (behaviour): a visitor who isn't signed in opening `/` no longer lands on `/sign-in`. Every other signed-in page still redirects to `/sign-in`.
- **Search engine basics**: the front page gets a title, description, canonical URL and Open Graph data with a language-neutral image (the logo and the name, drawn by `pnpm icons:generate`). `/robots.txt` and `/sitemap.xml` are served by the app; the sitemap lists `/`, `/privacy` and `/terms`. Every other page is marked `noindex`.
- Search engines index the front page in the language they get (Finnish without a cookie or browser language): the app keeps the language out of the URL, so there are no `hreflang` alternates.

## Capabilities

### New Capabilities
- `front-page`: the public front page at `/` for visitors who aren't signed in, the flats list at the same address for signed-in users, and the metadata, robots rules and sitemap for search engines.

### Modified Capabilities
- `authentication`: "Pages for signed-in users only" exempts the front page at `/`, `/privacy` and `/terms`; its visitor scenario moves to a signed-in page. "Signing out": after signing out, `/` shows the front page.
- `account-deletion`: "Confirming the account deletion with an emailed code": after the deletion, `/` shows the front page instead of redirecting to `/sign-in`.

## Impact

- **Tables:** none. No new personal data, cookie or log event; reading the front page logs nothing.
- **UI screens:** a new public front page. The Design canvas has no front page; it follows the sign-in page's look (the logo, the tagline and the language menu at the top) and the app's theme in both colour schemes.
- **Routes:** `/` moves out of the pathless `_authed` layout into a root route that renders the front page or, through the signed-in checks factored out of `_authed.tsx`, the flats list inside the signed-in layout. New server routes `/robots.txt` and `/sitemap.xml`.
- **Head metadata:** `noindex` by default in `__root.tsx`, indexable on `/` (signed out), `/privacy` and `/terms`.
- **Assets:** `public/og-image.png` (1200 × 630), drawn by `scripts/generate-icons.ts`.
- **Messages:** new `front_page_*` keys in fi, sv and en (term bank checked).
- **Tests:** e2e tests that expect a signed-out `/` to redirect (the not-found page's home link, the offline page's retry, account deletion's other device) open a signed-in page or expect the front page; the accessibility scan covers the front page.
- **User guide:** *Aloitus* describes the front page before signing in; citations of the modified requirements are rehashed.
- After the deploy (not in this change): Google Search Console and Bing Webmaster Tools, `noindex` on `dev.kotivalo.app`, descriptions on the guide's pages (#266, "Afterwards").
