## Why

Kotivalo looks for its first users, and what interests them most, the AI features, comes with Kotivalo Plus, which can't be bought yet. An operator can grant Plus by hand (README, "Granting Plus by hand"), but the grant never ends: someone has to remember each tester and remove it. A trial of, say, 30 days should start with one short command and end by itself.

## What Changes

- **Plus granted by hand can have an end.** A grant with an end is removed by the daily cleanup on its first run after the end, so it lasts at least the promised time and at most a day more. Nothing the user has entered is deleted; they are on the free tier again. A grant without an end stays until an operator removes it, as today.
- **A command to grant it:** `pnpm plus:grant <email> [days]`, 30 days when none are given. It prints the date Plus ends, or that nothing was granted. Running it again starts the days again from now, which extends a trial and gives an end to a grant made earlier without one. It never touches a paid subscription.
- **A paid subscription takes over** a grant with an end, so the trial's end can't take away Plus that someone pays for.

Not included:
- A code or a link that a tester uses to start the trial without the operator. It needs a page, limits against misuse and texts in three languages; worth it once there are more testers than is comfortable to add by hand.
- Showing the end in the app, or an email before it. The operator tells the tester the date the command prints.
- Buying Plus while a trial is on: it is refused with `plus_already_active`, as for any grant by hand. Selling is closed in production; this is looked at again when it opens (#303).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plus`: two new requirements, "Plus granted for a limited time" and "Granting Plus with a command".

## Impact

- **Tables:** `plus_subscriptions` gets a nullable column `expires_at`. The migration only adds a column, so the previous version keeps working.
- **Personal data:** one new date per granted user, when the granted Plus ends. The privacy notice (with `PRIVACY_DATE`), `docs/privacy/record-of-processing.md` and the data export follow. `TERMS_VERSION` stays: what users agree to doesn't change.
- **UI screens:** none, and no canvas screen.
- **Server:** the daily cleanup (`server/db/cleanup.ts`) and the billing sync (`billing.repository.server.ts`). Everything that asks "has Plus" is unchanged, because an ended grant's row is deleted.
- **Scripts:** `scripts/plus-grant.ts` and `scripts/plus-grant/`, the package script `plus:grant`, README and CLAUDE.md. Running it needs a Cloudflare sign-in that may write to D1.
- **User guide:** no page changes; the requirements go in `docs/guide/not-in-guide.json`.
