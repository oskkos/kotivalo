## Why

A landlord who hears about Kotivalo sees screenshots on the front page, but has to make an account and enter a flat before seeing what the app does with a year of data. An open demo (#333) shows a filled-in Kotivalo with one tap, and what Kotivalo Plus adds. Saving for real can already be tried for free on one flat, so the demo only has to show, not save.

## What Changes

- **A demo at `demo.kotivalo.app`**, a third deployment beside production and staging, with a database and a bucket of its own.
- **No sign-in.** The visitor picks a role on the page `/demo`: **Annika**, who has Kotivalo Plus and three flats, or **Oskari**, who is on the free tier with one flat of his own and one shared with Annika. A band on every page names the role, changes it and leads to a free account.
- **Nothing is saved.** The Worker's database and file storage are read-only in the demo, so no code path can write. A change is refused with an explanation and a link to a free account. Papers and tax questions are not sent to an AI provider, but readings stored in the demo data are shown.
- **Language and appearance work**, kept in the visitor's browser. Downloads work, because they only read.
- **Fresh every night from `develop`**: the workflow `demo.yml` fills in the demo's own data through the app's forms, resets the database and deploys. The demo data gets sample papers that can be opened.
- **The front page gets the button _Kokeile demoa_.**
- **Counted in the logs, without personal data:** how many entered, in which role, and which changes were refused.
- **A limit on requests** per visitor, no scheduled jobs, no email, push, payments or AI provider, and no secrets.

Not included: a demo that saves changes, a tenant's demo (with the tenant view), buying Plus from the demo (#303).

**Tables:** none added or altered.

**Screens:** the front page, a new role page `/demo`, a new band, the account page (language, appearance, no sign-out or install section in the demo) and the alert for a refused change. The Design canvas has no board for the role page or the band; they follow the front page and the staging band.

**Personal data:** nothing new is stored. The demo sets one cookie, the chosen role. The privacy notice's cookie paragraph and `docs/privacy/record-of-processing.md` say so; `PRIVACY_DATE` changes and `TERMS_VERSION` doesn't.

## Capabilities

### New Capabilities
- `public-demo`: the open demo: its deployment, entering without an account, the two roles and their data, refusing changes, what works in the browser only, the band, the nightly deploy, the request limit and the counts.

### Modified Capabilities
- `front-page`: "The public front page" gets the button to the demo.
- `ai-services`: "Where AI processing happens" gets the setting `stored`, which shows stored readings and has no provider.
- `staging`: "The test hooks are open only where no email is sent" stays closed for the demo's transports, which send nothing either.
- `privacy`: "The privacy notice names what the browser keeps on the device" adds the demo's cookie.

## Impact

- **Platform:** `context.server.ts`, `auth.server.ts` (a demo `Auth`), `db.server.ts` and `storage.server.ts` (read-only), `mailer.server.ts` and `push.server.ts` (`off`), `ai.server.ts` (`stored`), `request.server.ts`, `client-log.server.ts`, `version.server.ts`; `src/start.ts` (a server-side function middleware).
- **UI:** `FrontPage`, the root route, a new `features/demo/`, `AccountPage`, `ReasonAlert`, `failureReason()`, the two reading hooks, the install offers.
- **Deploy:** `env.demo` in `wrangler.jsonc`, `.github/workflows/demo.yml`, the staging scripts taught a second target, a Playwright config that fills in the demo's data.
- **By hand, by the owner:** the database and the bucket, a deploy token and the GitHub environment `demo`.
- **Shared with production:** the Free plan's daily requests, D1 rows and log events (design.md, "Risks").
- **Dependencies:** none.
