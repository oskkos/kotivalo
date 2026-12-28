## Why
Kotivalo is for landlords in Finland and is written in Finnish first, but before sign-in the pages follow the browser language. Many Finns have an English browser, so the front page and the demo open in English for them.

## What Changes
- Before sign-in every page is in Finnish until the visitor chooses another language. The browser language is no longer used.
- A chosen language is remembered as now, in the `kotivalo_locale` cookie, and goes along from the front page to the demo and from the demo to the sign-in page, which are at different addresses. An invitation email's link opens in the email's language.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `front-page`: the page's language, and the demo link's address.
- `authentication`: the language before sign-in, and the `language` parameter.
- `account`: a scenario that named the browser language.
- `sharing`: the invitation email's link opens in the email's language.
- `public-demo`: the role page's language, and the address of the link to make an account.

## Impact
Paraglide's strategy, the server entry, the offline page, the links between the site and the demo, and the Playwright tests and the guide's captures, which chose their language by the browser. A signed-in user's language, stored on the account, doesn't change. A new account made without choosing a language is in Finnish.
