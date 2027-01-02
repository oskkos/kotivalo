## Why

Kotivalo Plus can be bought, managed and withdrawn from, but selling is closed in production until the texts a buyer relies on exist (#303). `prepare-plus-sales` built what the code needed. This change writes the terms of sale and the privacy texts, tells visitors the price and users how to buy, and opens selling.

## What Changes

- **The terms of sale** are in the terms of use (`/terms`), in a section of their own, followed by the withdrawal instructions and the withdrawal form. What they promise (the Finnish draft is in design.md, "The Finnish texts"):
  - The price of a running subscription can be raised only when the listed costs of providing Plus rise, by no more than the rise and at most 10 % a year, with a month's notice by email and from the next renewal at the earliest. It is lowered when those costs fall substantially.
  - The daily limits of the AI features can be lowered when the costs of using AI rise substantially. It is a change to the service: told ahead, and a buyer it harms more than slightly can cancel.
  - If Kotivalo, Plus or an account is closed by the operator, or the buyer doesn't accept new terms, the price of the unused time is refunded.
  - The statutory liability for defects applies to Plus. The "as is" clause stays for the free version only, because the Consumer Protection Act (chapter 5 a) doesn't allow it for a paid digital service.
  - When the service may be changed, how it is told and when the buyer may leave because of it.
- **`TERMS_VERSION` goes from 6 to 7**: every user is asked to accept the terms again.
- **The order confirmation has the terms of sale and the withdrawal instructions as text**, not as a link. The Act asks for the information and the instructions on a durable medium, and a page can change later.
- **"At the same price" goes** from the purchase page, the payment page and the order confirmation. They say instead that the subscription renews until it is ended, and that a price change is told by email at least a month ahead.
- **The purchase page** says where the terms of sale and the withdrawal form are, with a link straight to them, and mentions the statutory liability for defects, which has to be told before the order.
- **The privacy notice names Stripe**: what it gets, in which roles, transfers to the United States, and how long purchase data is kept, also after the account is deleted. Also the record of processing and the list of subprocessors.
- **Mistral AI is added to the providers named in the terms' processor section.** It reads papers that may name tenants, but the section names only Cloudflare and Resend. The gap is older than this change; the terms are accepted again anyway.
- **The front page tells the price**, while Plus is for sale.
- **The user guide gets a page** on buying Plus, managing and ending the subscription, and withdrawing.
- **A check of the live Stripe account**, `pnpm stripe:check`: the key, the product, the portal, the webhook and the payment page in three languages, without paying.
- **Selling opens**: the seller's address and phone number are filled in, and `PLUS_SALES` is `open` in production. Merging this change is the opening.

### No test purchase with a real card

#303 and the README plan one real purchase and refund by the owner. Stripe's documentation says that its services agreement prohibits testing in live mode with real payment details. The live check above replaces it, and the first real order is followed by hand.

### What only the owner can do, before the merge

1. Give the seller's postal address and phone number.
2. Set up the live Stripe account (README) and its two production secrets. A small pull request of its own then sets `PAYMENTS` to `stripe` with `PLUS_SALES` still `closed` (design decision 1).
3. Send the finished texts and the order path to the KKV's advice for businesses, with the questions in design.md, and decide on the answer.
4. The VAT registration for purchases and the bookkeeping sheet (#183).

## What's new

**Size:** big
**Entry:** buy-plus
**Title:** Kotivalo Plussan voi nyt ostaa
**Text:** Voit hankkia Kotivalo Plussan tilisivulta vuodeksi tai kuukaudeksi kerrallaan. Plussassa ei ole asuntorajaa, ja saat muistutukset, tilaston, vuokralaskut ja kuittien lukemisen.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plus-subscription`: where Plus is sold (open in production), the purchase page (where the terms of sale are, how a price change is told, the liability for defects), the order confirmation (the terms of sale and the withdrawal instructions as text), and a new requirement for the terms of sale.
- `privacy`: the privacy notice (purchases, Stripe, how long purchase data is kept) and the terms of use ("as is" only for the free version, the terms of sale, the providers).
- `front-page`: the price while Plus is for sale.

## Impact

- **Tables:** none added or altered.
- **Settings:** production's `PLUS_SALES` `open`. `PAYMENTS`, `STRIPE_PRODUCT_ID` and the secrets `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` come in the connecting pull request before this one.
- **Code:** `features/privacy/` (texts, versions, links to a section), `features/plus-subscription/` (purchase page, order email), `features/front-page/`, `lib/seller.ts`, `features/whats-new/`, `scripts/stripe/`.
- **UI:** `/terms`, `/privacy`, `/plus` and the front page. The Design canvas has a board for none of them; they keep their present layout.
- **Privacy:** a new recipient (Stripe) and a new kind of data in production (the purchase). `PRIVACY_DATE`, `TERMS_VERSION`, `docs/privacy/record-of-processing.md` and `docs/privacy/subprocessors.md` change.
- **Messages:** new texts for the purchase page, the order email, the front page and the entry, in three languages. The legal texts are content, also in three languages.
- **Docs:** the guide (a new page, `kotivalo-plus` and `tietosuoja`, `not-in-guide.json`), README "Payments", CLAUDE.md, CONCEPT.md §4.6, `docs/agents/current-state.md`.
