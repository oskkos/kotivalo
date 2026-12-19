## 1. The signed-in checks shared, `/` as a root route

- [x] 1.1 Move `_authed.tsx`'s checks to `signedInContext(user, location)` in `features/authentication/` and its component to `components/SignedInFrame.tsx` (design 1); `_authed.tsx` uses both
- [x] 1.2 Move `src/routes/_authed/index.tsx` to `src/routes/index.tsx`: `beforeLoad` reads the session once and, for now, still redirects a visitor to `/sign-in`; the loader and the flats list inside `SignedInFrame` as before. No behaviour change: `pnpm typecheck`, `pnpm lint`, the route and layout tests, and the Playwright specs of the flats list (`e2e/home.spec.ts`, `e2e/properties.spec.ts`) and of welcome and accepting the terms pass
- [x] 1.3 Vitest for `signedInContext()`: a reset language reloads, a user without a name goes to `/welcome`, a user who hasn't accepted the terms goes to `/accept-terms` except on the terms-free paths

## 2. Search engine plumbing

- [x] 2.1 Pure `robotsTxt(origin)` and `sitemapXml(origin)` in `features/front-page/` with unit tests "The robots rules" and "The sitemap" (the text and the XML for `https://kotivalo.app`)
- [x] 2.2 Server routes `src/routes/robots[.]txt.ts` and `src/routes/sitemap[.]xml.ts` (content type, status 200, no session), and the request-origin helper for canonical URLs (design 4; the helper lands in group 4 with its first use, because Knip refuses an unused export)
- [x] 2.3 `<meta name="robots" content="noindex">` by default in `__root.tsx`; `/privacy` and `/terms` override it. Check the router keeps the child's tag (design 3)
- [x] 2.4 `public/og-image.png` (1200 × 630, the logo mark and the name) drawn by `scripts/generate-icons.ts`, committed; CLAUDE.md's `pnpm icons:generate` line names it
- [x] 2.5 Playwright in `e2e/front-page.spec.ts` under "The public pages for search engines": "The robots rules" and "The sitemap" over HTTP, "The sign-in page is not indexed", "The privacy notice can be indexed"

## 3. The front page component and its copy

- [x] 3.1 `front_page_*` messages in Finnish, then Swedish and English with the `translate` skill and the `term-critic` review, following the message of design 6: the title, description, the first-sign-in line, the main message (a flat owned together), who it is for, the supporting messages (the law's deadlines and late rent, co-owners' changes, three languages), what it does, what is coming (the tenant view, the lease to the new tenant form), the free tier and Plus, the screenshot alternative texts, the guide link. The meta description carries the main message too
- [x] 3.2 `features/front-page/FrontPage.tsx` (design 6 and 7): the header card with the logo, tagline, `LanguageMenu` and _Kirjaudu sisään_; the sections; the screenshots; the guide and Plus links with `guideUrl()`; `LegalLinks`; `Page width="page"`
- [x] 3.3 Component tests: the sections and links in Finnish, the guide link in Swedish, the screenshots' alternative texts

## 4. Turning the front page on

- [x] 4.1 `src/routes/index.tsx` renders `FrontPage` for a visitor instead of redirecting, with the front page's head (title, description, canonical, Open Graph, `index, follow`); the flats list keeps `noindex`
- [x] 4.2 Playwright in `e2e/front-page.spec.ts`: "A visitor sees the front page" (the button in view at 390 × 844), "Signing in from the front page", "The front page in Swedish", "Choosing the language on the front page", "A signed-in user gets the flats list", "A user without a name is still asked for one", "Opening the installed app signed out", "The front page's metadata", "A signed-in user's flats list is not indexed"; the front page in the axe scan (`e2e/accessibility.spec.ts`) in both colour schemes
- [x] 4.3 Tests that relied on a visitor's `/` redirecting: "A visitor is sent to sign in" and "Signing out ends the session" (`e2e/sign-in.spec.ts` or where they are), "Deleting with the emailed code" and "Every device is signed out" (`e2e/account-deletion.spec.ts`), the not-found page's home link (`e2e/home.spec.ts`), the offline page's retry (`e2e/install.spec.ts`), and any helper in `e2e/support/` that opens `/` before signing in
- [x] 4.4 `docs/agents/current-state.md` (the front page, the root route, robots and sitemap), CONCEPT.md §3 (a Front page row), CLAUDE.md "Signed-in pages" (the root route's exception), `openspec/config.yaml` if its summary changes

## 5. The user guide

- [x] 5.1 With the `generate-user-guides` skill: *Aloitus* in fi, sv and en says Kotivalo opens on the front page and signing in starts from _Kirjaudu sisään_, with a screenshot of the front page in its capture script; cite "The public front page" and "The flats list stays at the root address for signed-in users", rehash the citations of the modified authentication and account-deletion requirements
- [x] 5.2 "The public pages for search engines" in `docs/guide/not-in-guide.json` with the reason (nothing a user does or sees in the app)
- [x] 5.3 `pnpm guide:check` passes; *Aloitus* captured with a fresh `GUIDE_DEMO_TAG` and looked at in three languages

## 6. The full run and the archive

- [x] 6.1 `pnpm check:traceability` and the full `pnpm test` pass locally; CI is green on the last push
- [x] 6.2 The `pr-review` skill, and its findings handled
- [x] 6.3 `openspec archive add-public-front-page` as the PR's last commit, with the purpose of the `front-page` spec written
