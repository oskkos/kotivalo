## Context
Paraglide resolves the language on the server from the cookie, then `Accept-Language`, then Finnish. The cookie is set only by a choice or by signing in. The demo is at `demo.kotivalo.app`, and the cookie belongs to one host.

## Decisions
1. **The browser language is dropped for every page before sign-in**, not only for `/` and `/demo`. Otherwise a visitor would go from a Finnish front page to an English sign-in page.
2. **The language goes to the other host in the address**, `?language=sv`: the server sets the cookie and redirects to the same address without the parameter, before the app runs. A cookie for the whole domain was the alternative, but then production and the demo would share it, and the host-only cookies already set would compete with it.
3. **The links always carry the page's language**, so the page that opens is in the language of the page the visitor came from.
4. **The parameter changes no account's language.** It sets only the cookie, which never does.

5. **The invitation email's link carries the email's language**, because the invited person is often new and has chosen none. Links in emails to account holders don't: the account has the language.

## Risks
- Someone who reads no Finnish gets a Finnish page first. The language menu is at the top of each of these pages.
