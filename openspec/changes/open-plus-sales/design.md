## Context

Buying was built in `add-plus-subscription` (#185) and made ready in `prepare-plus-sales` (#303). In production `PAYMENTS` is `off` and `PLUS_SALES` `closed`. `src/wrangler-config.test.ts` refuses to open either before its conditions are met: the secrets and the product, Stripe in the privacy notice, the terms of sale, the seller's address and phone number.

Sources read on 2027-01-01. This is our own reading, not legal advice:

- **The Consumer Protection Act** (38/1978, consolidated, Finlex open data).
  - Chapter 5 a, digital services: a term that departs from it to the consumer's harm is void (section 3); the seller answers for a defect that shows during the subscription (15); correction, price reduction, cancelling the contract and damages (17–22); changing the service needs a reason stated in the contract, no extra cost and a clear notice, and a harmful change also a notice in good time on a durable medium and a right to cancel within 30 days (27). The chapter doesn't cover a service for which no price is paid and personal data is used only to provide it (1).
  - Chapter 6, section 9: before the order, among others, the withdrawal conditions with the form, **a mention of the statutory liability for digital services** (item 14), how a continuing contract is ended, and compatibility. Section 13: the confirmation has all of it, with the withdrawal form **and instructions**, on a durable medium. `prepare-plus-sales` has neither the mention nor the instructions.
  - Chapter 6, section 15: a service may be started during the withdrawal period when the consumer has expressly asked for it. Section 19: without the request the consumer owes nothing for that time.
- **The Ministry of Justice's decree 110/2014**, annex I (the instructions, as amended by 165/2026) and annex II (the form).
- **The KKV on changing contract terms** (2015): the grounds for a price rise must be listed exhaustively in the terms, a large single rise isn't allowed, and a change takes effect a month after the notice at the earliest.
- **The Accounting Act** (1336/1997), chapter 2, section 10: vouchers are kept six years from the end of the year in which the accounting period ended.
- **Stripe's data processing agreement** (28.9.2026) and its FAQ: Stripe is a processor when it provides its services, and a controller of its own for fraud prevention, its legal duties and choosing banks and payment methods. Transfers to Stripe, LLC rest on the Data Privacy Framework, with the standard contractual clauses behind it. No fixed retention time is given.
- **Stripe's testing documentation**: "The Stripe Services Agreement prohibits testing in live mode using real payment method details."

## Goals / Non-Goals

**Goals:**
- A buyer knows before ordering, and has in their email afterwards, everything the law asks for.
- The terms promise only what the app does or what the owner can do by hand.
- Opening is one merge, and undoing it harms no one who has paid.

**Non-Goals:**
- Automatic refunds of unused time. They are rare and made in Stripe's Dashboard.
- Building the price change of running subscriptions, or a tier above Plus (decision 2).
- Selling to businesses on terms of their own, VAT on sales, campaign codes.
- Telling users by email from the app about changed legal texts (decision 7).

## Decisions

### 1. Connect first, open by merging

Every merge deploys. Two merges, in this order:

1. **The connecting pull request**, outside this change and small: `PAYMENTS` `stripe`, the product id and the two secrets on the required list, with `PLUS_SALES` `closed`. The present spec allows it ("The provider can be connected before selling opens"). No customer is created and no personal data goes to Stripe. The webhook can be tried with an event from the Dashboard.
2. **This change.** It stays a draft until the owner's steps are done. Its last implementation group opens `PLUS_SALES`.

If the deploy of the second fails and rolls back, production is at the first: nothing is for sale, and someone who managed to pay is still followed. With both in one merge, the rollback would turn `PAYMENTS` off under a buyer.

*Alternative:* merging the texts first and opening in a third pull request. The terms would then ask everyone to accept selling that isn't open, and the front page and the guide would have to wait for the third anyway.

### 2. The price can follow the costs, within a limit

Agreed with the owner on 2027-01-01. The KKV asks for an exhaustive list of grounds, no large single rise, a clause that works in both directions, and a month's notice. So:

- The grounds are the prices of hosting, AI, email and payment services, and VAT or another tax on the sale. New features or a better margin aren't grounds.
- A rise is at most the rise of the costs, and at most 10 % a year. The limit is our own choice: the KKV's guidance gives no general percentage. VAT, if Kotivalo becomes liable for it, can thus be passed on only step by step.
- A paid period keeps its price. The new one is charged at the next renewal at the earliest, and the buyer can end the subscription before it.
- New subscriptions can be priced freely.

"Renews at the same price" is on the purchase page, the payment page (`plus_checkout_terms`) and in the order confirmation today. Nobody has bought yet, so the promise can still be changed; all three change with the terms.

Changing the price of running subscriptions and the email about it aren't built now. That is a change of its own when it is needed. The account page already shows the amount read from the provider.

**A higher tier later** (a Premium above Plus) needs nothing in these terms: it is another product with its own price, which a user orders themselves. What the present subscribers have in Plus can't be moved to it, nor their limits lowered to sell it.

*Alternative:* a price that never changes for a running subscription. Simpler, but it binds for as long as the subscriber stays.

*Alternative:* the seller ending single subscriptions and offering new ones at a new price. It may be seen as going around the rules on price rises.

### 3. The terms name no amount

The terms say that the price is the one shown on the purchase page and in the order confirmation. The amounts stay in `plus-price.ts` alone, and a new price for new subscriptions doesn't ask every user to accept the terms again. The guide names no amount either; the front page formats it from the same constants.

### 4. "As is" is for the free version

The section on liability is split. For the free version it stays as it is. For Plus it says that the statutory liability applies and points to the terms of sale. The sections on tax figures, readings and tax answers stay: they say what the features are, and they apply to both.

### 5. One source for the terms of sale

The terms are content (`features/privacy/content/terms.*.ts`). A section gets an optional `id`, which the page renders as the anchor, and two sections have one: `myyntiehdot` and `peruuttaminen`, the same in every language.

- `/plus` links to `/terms#myyntiehdot`.
- The order confirmation takes the same two sections from the content and renders them as text: links as the text and the address, the support address as text. What the buyer accepted and what the email has can't differ.
- The form's lines come today from messages and are filled in by the email. They move to `src/lib/withdrawal-form.ts`, and a new block kind shows them, unfilled except the seller and the service, on `/terms`. The email leaves that block out and keeps its own, filled-in form at the end.

The seller's details in the terms come through a part kind of their own, as the support address does, so that the address and the phone number are in one place.

That place is the deployment, not the code (decided on 2027-01-02): the repository is public, and an address committed to it stays in its history after it has changed. Production has them as the Worker secrets `SELLER_ADDRESS` and `SELLER_PHONE`, on the required list, so a deploy without them fails. They aren't secret: the purchase page, the public terms and the order confirmation show them. Local runs and staging have made-up ones, and the demo has none. The context's `seller` reads them, and the routes of `/plus` and `/terms` get them with `getSeller`.

The instructions follow annex I of the decree word for word, in its formal address, as the form does. Using the model is optional, but the model is known to be enough. Item 3 (the online function) points to *Peruuta osto* on the account page. Item 6 (paying for the time used) is left out, because everything is refunded.

*Alternative:* a PDF of the terms attached to the email. It needs drawing on the Worker or a file made by hand per version and language.

### 6. What the purchase page adds

Under the checkbox's link to the terms, one line: the terms of use have the terms of sale, the withdrawal instructions and the form (a link to the section), and the statutory liability for defects applies to Plus. The checkbox's text stays.

No second checkbox asks to start the service at once (chapter 6, section 15). Its purpose is to charge for the time used, and Kotivalo refunds everything. Whether the request is needed anyway is a question for the KKV (below).

### 7. No email about the new provider

The privacy notice says that essential changes, *such as a new service provider*, are also told by email before they take effect. The owner said on 2027-01-01 that Kotivalo has no outside users yet, so there is no one to email. The promise stays in the notice. `pnpm funnel` is looked at just before the merge: if outside users have come, they are emailed first, by hand.

A way to email every user from the app is needed at the latest before the first price change (decision 2). It is a change of its own.

### 8. Purchase data outlives the account

Deleting the account ends the subscription and removes `plus_billing`. The customer, the invoices and the payments stay in Stripe, and the owner's books have their vouchers, because the Accounting Act asks for six years. The privacy notice says so, with the legal basis (a legal obligation). Nothing in the code changes.

### 9. The live check stops before paying

`pnpm stripe:check` (`scripts/stripe/check.ts`) takes the key from the environment and uses the app's own `createBilling()`:

1. Reads the account (charges enabled, the public business details), the product (active), the portal's settings (ends at the period's end, no switching of plans) and the webhook endpoint (its address and the five events), and names what is wrong.
2. Makes a customer with the address it is given for each language, because opening a page closes the customer's other ones, opens a payment page for each and prints the links. The owner looks at the order button, the price and the payment methods, on a phone also Apple Pay and Google Pay.
3. On Enter, closes the pages and deletes the customers.

It tries the key's permissions, the product and the page's parameters, which nothing did before the first purchase. What stays untried in live mode: paying, the customer portal and the refund. They have been tried in the sandbox with the same code.

It runs against the sandbox first. The pure part (what is wrong with the settings read) has unit tests.

The live key is a restricted one with only the permissions the calls need; the sandbox run uses a restricted key with the same ones, so that a missing permission shows there.

**What the live run showed (2027-01-02):** the product, the portal's settings and the webhook endpoint have nothing wrong, and the payment page opens with the live key. The owner looked at it in the three languages and on a phone with a wallet, and at the seller's name, without paying. The account's own details weren't read, as the key has no _Accounts_ read, so the owner looked at them in the Dashboard. Before it, the live endpoint answered 200 to a signed `customer.created` event, added to its events for the trial.

### 10. The price on the front page follows `PLUS_SALES`

The visitor's page asks `plusForSale` through a server function that needs no session. With selling closed again the price goes away, as the buttons do.

### 11. Rejecting new terms (after the review)

Withdrawing is a right the law gives, so `/plus/withdraw` opens without accepting a new version of the terms, as the account pages do. A buyer who cancels because of new terms writes to the support address before deleting the account: deleting ends the subscription without a refund, and refunds of unused time are made by hand. The terms of sale and the acceptance page both say so. Writing first is advice, not a condition: the terms say that the refund is paid also when the account is already deleted, as the payment can still be found at Stripe. The sentences were written after the owner approved the decision, not the wording.

### 12. Following the first orders

Until the first yearly or monthly order has gone through, the owner looks at Stripe's payment emails and, for the first order, at the log: the webhook answered 200, the confirmation was sent, Plus is on. README gets the steps. If something is wrong: `PLUS_SALES` `closed` in a pull request, about 15 minutes to production.

## The Finnish texts

For the owner's review. Swedish and English are translated from the approved Finnish with the `translate` skill.

### Terms: *Vastuu* (replaces the present section)

> Ilmaisversio tarjotaan sellaisenaan, ilman takuuta sen toimivuudesta, saatavuudesta tai virheettömyydestä. Ylläpitäjä ei vastaa vahingoista, jotka johtuvat ilmaisversion käytöstä tai siitä, ettei se ole käytettävissä, ellei pakottava lainsäädäntö muuta edellytä.
>
> Kotivalo Plussaa koskee lakisääteinen virhevastuu. Siitä kerrotaan Kotivalo Plussan myyntiehdoissa.
>
> Lataa tietosi säännöllisesti tilisivulta, jos haluat pitää niistä oman kopion.

### Terms: *Kotivalo Plussan myyntiehdot* (new, after *Vastuu*)

> Nämä ehdot koskevat Kotivalo Plussan ostamista. Muut käyttöehdot koskevat myös Plussaa.
>
> - **Myyjä.** Oskari Kosonen, Y-tunnus 3675431-4, [osoite], [puhelin], [tukiosoite].
> - **Mitä ostat.** Kotivalo Plussan sisältö ja käytön rajat kerrotaan ostosivulla ja tilausvahvistuksessa. Plus tulee käyttöösi, kun maksu on vahvistettu. Kotivalo toimii ajantasaisella selaimella ja tarvitsee verkkoyhteyden.
> - **Hinta.** Hinta on se, joka näkyy ostosivulla ja tilausvahvistuksessa. Maksetun kauden hinta ei muutu.
> - **Hinnan muuttaminen.** Myyjä voi korottaa voimassa olevan tilauksen hintaa vain, jos Kotivalo Plussan tuottamisen kulut nousevat: palvelin-, tekoäly-, sähköposti- tai maksupalvelun hinnat taikka arvonlisävero tai muu myyntiin kohdistuva vero. Korotus on enintään kulujen nousun suuruinen ja enintään 10 % vuodessa. Jos nämä kulut laskevat olennaisesti, hintaa lasketaan vastaavasti. Muutoksesta ja sen syystä ilmoitetaan sähköpostilla vähintään kuukautta ennen kuin se tulee voimaan, ja uusi hinta veloitetaan aikaisintaan seuraavan uusiutumisen yhteydessä. Jos et hyväksy uutta hintaa, voit päättää tilauksen ennen sitä.
> - **Maksaminen.** Maksat kortilla etukäteen vuodeksi tai kuukaudeksi kerrallaan. Maksun hoitaa Stripe. Kun tilaus uusiutuu, maksu veloitetaan samalta kortilta. Jos veloitus ei onnistu, sitä yritetään uudelleen, ja Plus on sen ajan käytössäsi. Jos maksu ei onnistu uusillakaan yrityksillä, tilaus päättyy.
> - **Kesto ja päättäminen.** Tilaus jatkuu, kunnes päätät sen. Voit päättää sen milloin tahansa tilisivulla, ja Plus on käytössäsi maksetun kauden loppuun. Kun päätät tilauksen itse, käyttämätöntä aikaa ei hyvitetä. Tilin poistaminen päättää tilauksen heti.
> - **Peruuttaminen.** Voit peruuttaa oston 14 päivän kuluessa syytä kertomatta, ja saat koko maksun takaisin. Ohje ja lomake ovat seuraavassa kohdassa.
> - **Virheet.** Myyjällä on lakisääteinen vastuu digitaalisen palvelun virheistä. Jos Plus ei toimi niin kuin on luvattu, kirjoita osoitteeseen [tukiosoite]. Sinulla on oikeus vaatia virheen oikaisemista. Jos virhettä ei oikaista, voit lain mukaan vaatia hinnanalennusta tai purkaa sopimuksen. Sinulla voi olla oikeus myös vahingonkorvaukseen.
> - **Muutokset palveluun.** Kotivalo Plussaa voidaan muuttaa, jos laki, viranomaisen päätös tai ohje sitä edellyttää, jos se on tarpeen tietoturvan tai väärinkäytön estämisen takia, jos ominaisuuden tarvitsema palveluntarjoaja tai tietolähde muuttuu tai lopettaa, tai kun ominaisuutta parannetaan tai se korvataan vastaavalla. Tekoälyominaisuuksien päivittäisiä käyttörajoja voidaan laskea, jos tekoälyn käytön kulut nousevat olennaisesti. Muutoksesta ei aiheudu sinulle kuluja, ja siitä kerrotaan sovelluksessa. Jos muutos haittaa käyttöäsi muuten kuin vähäisesti, kerromme siitä sähköpostilla vähintään 30 päivää etukäteen. Voit silloin purkaa sopimuksen 30 päivän kuluessa ilmoituksesta tai muutoksesta sen mukaan, kumpi on myöhemmin.
> - **Muutokset ehtoihin.** Jos et hyväksy käyttöehtojen uutta versiota, voit purkaa sopimuksen.
> - **Milloin käyttämätön aika hyvitetään.** Saat käyttämättömän ajan hinnan takaisin, jos purat sopimuksen edellä kerrotusta syystä, jos Kotivalo tai Kotivalo Plus lopetetaan tai jos ylläpitäjä sulkee tilisi. Lopettamisesta ilmoitetaan sähköpostilla vähintään 30 päivää etukäteen.
> - **Erimielisyydet.** Ota ensin yhteyttä osoitteeseen [tukiosoite]. Jos asia ei selviä, saat apua kuluttajaneuvonnasta (kkv.fi/kuluttajaneuvonta) ja voit viedä sen kuluttajariitalautakunnan käsiteltäväksi (www.kuluttajariita.fi).

### Purchase page, payment page and order confirmation: instead of *samaan hintaan*

> Tilaus uusiutuu, kunnes päätät sen. Jos hinta muuttuu, kerromme siitä sähköpostilla vähintään kuukautta etukäteen.

### Terms: *Kotivalo Plussan oston peruuttaminen* (new)

The instructions of annex I for a service contract, with the seller's name, address, phone number and email address, and the text of item 3 about the online function: *tilisivulla kohdassa Peruuta osto*. Then the form of annex II.

### Terms: *Alihankkijat*

> … nimettyjä palveluntarjoajia (Cloudflare, Resend ja Mistral AI). …

### Privacy notice: what is collected

> **Kotivalo Plussan ostaminen.** Kun ostat Kotivalo Plussan, tallennamme tilauksen tunnukset maksupalvelussa, tilan, hinnan, laskutusvälin, kauden ja päättymisen päivät sekä mahdollisen peruutuksen ja palautuksen ajat. Kortin tiedot annat suoraan maksupalvelulle, eikä Kotivalo näe niitä. Peruste: sopimus. Kirjanpitoon säilytämme tositteet ostoista ja palautuksista. Peruste: lakisääteinen velvoite.

### Privacy notice: how long

> Tilauksen tiedot säilyvät Kotivalossa, kunnes poistat tilisi. Ostojen ja palautusten tositteet säilytetään kuusi vuotta sen vuoden lopusta, jona tilikausi päättyi, koska kirjanpitolaki edellyttää sitä. Ne säilyvät maksupalvelussa ja Kotivalon kirjanpidossa myös tilin poistamisen jälkeen.

### Privacy notice: who processes

> **Stripe Payments Europe, Limited** (Irlanti): Kotivalo Plussan maksut, tilaukset, kuitit ja palautukset. Palveluun lähtee sähköpostiosoitteesi, kielesi ja satunnainen käyttäjätunnuksesi, kun siirryt maksamaan, ja Stripen sivulla annat kortin tiedot. Stripe käsittelee tietoja Kotivalon puolesta ja omana rekisterinpitäjänään, kun se estää petoksia, täyttää lakisääteisiä velvoitteitaan ja välittää maksun pankeille. Tietoja siirretään myös Yhdysvaltoihin.

The paragraph on transfers adds Stripe to the companies under the Data Privacy Framework.

## Questions for the KKV's advice for businesses

1. Is the information on the purchase page, in the terms and in the order confirmation enough for a digital service sold by subscription?
2. Is an express request to start the service during the withdrawal period (chapter 6, section 15) needed, when the whole price is refunded on withdrawal?
3. Are the grounds for changing the service specific enough (chapter 5 a, section 27), also for lowering the daily limits of the AI features when their costs rise?
4. Are the grounds for raising the price specific enough, and is at most 10 % a year acceptable for a running subscription?
5. Can the disclaimers about tax figures and AI answers stand for a paid service as descriptions of it, or do they need a separate acceptance (chapter 5 a, section 11)?

Whether they comment on single texts isn't known. If they don't, or if the answer takes too long, the owner decides whether to ask a lawyer or to open.

**Decided on 2027-01-02:** the owner opens selling without waiting for the KKV's answer. The questions stay open, and a text that changes because of an answer is a change of its own. The owner also decided that the VAT registration for purchases and the bookkeeping sheet (#183), the look at the Data Privacy Framework list and a last reading of the texts don't hold up the opening.

## Risks / Trade-offs

- **The reading of the law is wrong somewhere** → the questions above; the full refund within 14 days and the refunds of unused time keep the cost of a mistake small. Missing withdrawal information would lengthen the withdrawal period by 12 months, so the instructions follow the decree's model.
- **Live paying, the portal and the refund are first tried by a customer** → the same code and a key with the same permissions have been tried in the sandbox; the owner follows the first order; `plus.*` errors raise an alert.
- **Everyone meets the acceptance page once** → one version raise covers all of it.
- **The draft waits weeks for an answer and falls behind** → the dates, the entry's place and the opening are in the last group, done just before the merge.
- **Costs rise faster than 10 % a year** → new subscriptions can be priced freely, and the AI limits can be lowered; the last way out is ending Plus with a refund.
- **The order confirmation gets long** → what was bought, how to end and how to withdraw stay first.
- **The guide shows pages no one can buy from if selling closes again** → accepted; closing is an exception.

## Migration Plan

No database change.

1. The owner sets up the live account and the secrets, and runs `pnpm stripe:check`.
2. The connecting pull request is merged. An event sent from Stripe's Dashboard is answered 200.
3. The texts are approved, the KKV has answered or the owner has decided, and there are no outside users to email (decision 7).
4. This change is merged. After the deploy: `/plus` offers buying, the front page has the price, `/terms` shows version 7.
5. The first order is followed.

**Undoing:** `PLUS_SALES` `closed` in a pull request. `PAYMENTS` is never turned off while anyone has a subscription.

## Open Questions

- The seller's address and phone number: settled on 2027-01-02, in production's secrets. The KKV asks for the address of the place of business, so a post-office box may not do.
- Which Stripe company is named in the notice: settled on 2027-01-01. Section 12 of Stripe's services agreement (modified 28.9.2026) puts Finland under Stripe Payments Europe, Limited, with Stripe Technology Europe, Limited as an additional party for regulated financial services. The data processing agreement (28.9.2026) has Stripe as a processor for its services and a controller of its own for fraud monitoring, anti-money-laundering and know-your-customer duties, with transfers to Stripe, LLC; Stripe, LLC states that it is certified under the Data Privacy Framework (its policy of 28.4.2026; the Department of Commerce's list was not opened). The live account's agreement is still worth a look.
- Whether Stripe's receipts show the seller's address and that the price has no VAT (#183). It is looked at in the sandbox and set in the account's invoice settings.
