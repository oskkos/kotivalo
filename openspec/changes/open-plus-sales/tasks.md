The PR stays a draft until group 7. Merging it opens selling. The owner's steps (group 6) can start at once and run beside groups 1–5.

## 1. The check of the live Stripe account

- [x] 1.1 `scripts/stripe/settings.ts`: a pure function that lists what is wrong in the account, product, portal settings and webhook endpoint it is given (design decision 9), with unit tests: a missing refund event, a portal that ends at once or lets plans be switched, an inactive product, an account without charges.
- [x] 1.2 `scripts/stripe/check.ts` and `pnpm stripe:check`: reads them with the key from the environment, opens a payment page in each language with the app's `createBilling()`, prints the links, and on Enter closes the pages and deletes the customers. It never prints the key. Knip finds it through the script in `package.json`.
- [x] 1.3 Run it against the sandbox with a restricted key (owner's key in the environment). Write the permissions it needs, and those of the app's other calls, in the README.
- [x] 1.4 README "Payments": setting up the live account (business details, product, portal, retries, receipts, webhook with its five events, restricted key, secrets), the order of connecting and opening (design decision 1), following the first order, and refunding unused time by hand. Remove "make the first purchase and its withdrawal yourself", with the reason. CLAUDE.md "Commands".
- [x] 1.5 Buy, end and withdraw once in the sandbox with that restricted key, so a missing permission shows here (the owner's key).

## 2. The terms of sale

- [x] 2.1 `src/lib/withdrawal-form.ts`: the form's lines from the messages, with the seller, the service and an optional order date; the order email uses it. No change in the email's content.
- [x] 2.2 Content types: an optional `id` for a section, a part for the seller's details from `SELLER`, a block for the form. `LegalDocumentView` renders them, with the anchor in view under the header. `content.test.ts` compares the ids and the new kinds across languages.
- [x] 2.3 The Finnish texts as approved in design.md: *Vastuu*, *Kotivalo Plussan myyntiehdot*, the withdrawal instructions word for word from annex I of decree 110/2014 (Finlex open data, amended by 165/2026), *Alihankkijat*. Swedish instructions from the decree's Swedish text, English from Directive 2011/83/EU, annex I(A), consolidated.
- [x] 2.4 Swedish and English terms through the `translate` skill; new terms in the term bank (terms of sale, liability for defects, withdrawal instructions) with the `term-critic` review.
- [x] 2.5 `TERMS_VERSION` 7 and `TERMS_DATE`.
- [x] 2.6 Vitest: no amount in the terms in any language. Playwright in `e2e/`: the scenarios of "The terms of sale" and the new ones of "The terms of use"; the axe scan of `/terms` in both colour schemes.

## 3. The order confirmation and the purchase page

- [x] 3.1 The two sections as text in the order confirmation, taken from the content (design decision 5), before the filled-in form. Unit tests in three languages: the same words as the content, one form, links with their address.
- [x] 3.2 Playwright: "The confirmation arrives after buying" also reads the terms of sale from the test inbox.
- [x] 3.3 "At the same price" replaced on the purchase page, the payment page (`plus_checkout_terms`) and in the order confirmation with the text in design.md, in three languages, and the comment on existing subscribers in `plus-price.ts` corrected. Tests for both scenarios.
- [x] 3.4 `/plus`: the line with the link to `/terms#myyntiehdot` and the liability for defects, messages in three languages. Component and Playwright tests. Look at it at 390 × 844 and 1280 × 800.
- [x] 3.5 Check in the sandbox that the payment page accepts the longer text of 3.3 (needs the owner's sandbox key, with 1.3).

## 4. The privacy notice

- [x] 4.1 Check from Stripe's agreement which company is the contracting party for Finland, and its present data processing agreement and Data Privacy Framework certification.
- [x] 4.2 The Finnish texts as approved in design.md, Swedish and English through the `translate` skill, `PRIVACY_DATE`. Playwright: "The privacy notice names the purchases and Stripe".
- [x] 4.3 `docs/privacy/record-of-processing.md` (purchases and bookkeeping, the source `stripe` in 1.6) and `docs/privacy/subprocessors.md` (Stripe, its two roles, links, the date of the review).

## 5. The price and the guide

- [x] 5.1 A server function without a session that answers `plusForSale`; the front page's loader asks it for a visitor only. The price line in three languages from `plus-price.ts`. Component tests, and Playwright for both scenarios (`closeNewPurchases`).
- [x] 5.2 The guide's page `kotivalo-plussan-ostaminen` in three languages with the `generate-user-guides` skill: buying, what to turn on, the confirmation, managing, ending, a failed payment, withdrawing, deleting the account. No amount on the page, and no screenshot of the fake provider's pages. In the sidebar and the front page's list, linked from `kotivalo-plus`.
- [x] 5.3 Remove `x-test-payments: off` from the guide's capture (`base-config.ts`) and check what it changes on the other pages' screenshots. Capture the new page and `kotivalo-plus`.
- [x] 5.4 `tietosuoja` in three languages (purchases, Stripe, the terms of sale, "as is" for the free version), and `aloitus`, which cites the front page's requirement. `docs/guide/not-in-guide.json`: remove the rows the new page cites, and give the rest ("Where Kotivalo Plus is sold", "Plus follows the paid subscription") a reason that is true once Plus is sold. `pnpm guide:check`.

## 6. Before opening: the owner's steps

- [x] 6.1 Groups 1–5 pushed with CI green; the `pr-review` skill, its findings fixed.
- [x] 6.2 The owner has the live Stripe account set up, and both production secrets set.
- [x] 6.3 The connecting pull request (`PAYMENTS` `stripe`, `STRIPE_PRODUCT_ID`, the secrets required, `PLUS_SALES` `closed`) is merged, and an event sent from Stripe's Dashboard is answered 200.
- [x] 6.4 The owner has run `pnpm stripe:check` with the live key and looked at the payment page in three languages, and on a phone with Apple Pay and Google Pay. What it showed is written in design.md.
- [x] 6.5 The owner has sent the texts and the order path to the KKV with the questions in design.md, and the answer, or the decision to open without it, is written in design.md. Text changes from it are made in all three languages and in the specs.
- [x] 6.6 The VAT registration for purchases and the bookkeeping sheet stay in #183: the owner decided on 2027-01-02 that they don't hold up the opening.
- [x] 6.7 The owner has given the seller's address and phone number: they go in production's secrets, not in the repository (design decision on the seller's details).

## 7. Opening

- [x] 7.1 Rebase on `develop`. The owner has set `SELLER_ADDRESS` and `SELLER_PHONE` as production's secrets. Look at `/plus`, `/terms` and the order confirmation with them.
- [x] 7.2 `PLUS_SALES` `open` in production; `src/wrangler-config.test.ts`: "Selling is open in production" in place of "Selling is closed in production".
- [x] 7.3 The entry `buy-plus` on top of `ENTRIES`, for everyone and with the guide page `kotivalo-plussan-ostaminen`, its messages in three languages (Finnish as approved in the proposal) and its line in `texts.ts`. `pnpm news:check`.
- [x] 7.4 `TERMS_DATE` and `PRIVACY_DATE` to the day of the merge.
- [x] 7.5 CONCEPT.md §4.6, CLAUDE.md "Payments", `docs/agents/current-state.md`, README's table of settings, and comments that say that nothing is sold in production (`wrangler.jsonc`, `e2e/support/payments.ts`).
- [x] 7.6 `pnpm funnel` on 2027-01-02: three accounts, all of them test users according to the owner, so there is no one to email about Stripe (design decision 7).

## 8. Archive

- [ ] 8.1 CI green on the last push.
- [ ] 8.2 `openspec archive open-plus-sales` as the PR's last commit, with the Purpose of `plus-subscription` corrected: selling is open in production.
