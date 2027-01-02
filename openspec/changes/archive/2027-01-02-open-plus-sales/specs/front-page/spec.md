## MODIFIED Requirements

### Requirement: The public front page
A visitor who is not signed in and opens `/` SHALL get the front page with status 200, not a redirect. The page SHALL be in the language resolved before sign-in (the language the visitor has chosen, kept in the `kotivalo_locale` cookie, or Finnish; the browser language is not used) and SHALL have the sign-in page's language menu. It SHALL show, in this order:
- the logo, the tagline _Valoa vuokranantajan arkeen_ and the language menu at the top
- the main message, as the page's heading: the flat's figures ready for the tax return, also when the flat is owned together (with a spouse, a sibling or an investment group); under it, that the owners share one view of the flat and each gets their own form 7H figures, and that a flat with one owner works the same way
- a button _Kirjaudu sisään_ under the main message that opens `/sign-in`, wholly visible without scrolling at 390 × 844 px, with the line that the first sign-in creates the account
- under that line, less prominent than the sign-in button, a button _Kokeile demoa_ that opens the demo at `https://demo.kotivalo.app/` in the page's language ("Entering the demo without an account"), with the line that it needs no account
- who Kotivalo is for: a private landlord with one to ten flats
- the supporting messages: reminders of the deadlines the law sets (the deposit return, the notice period computed by the law) and of late rent, with a rent payment recorded in one tap, marked as Kotivalo Plus; co-owners see each other's changes as they happen; Finnish, Swedish and English
- what it does: flats and tenants, rent payments, charges, income and expenses with receipts, ownership shares, and each owner's form 7H figures
- screenshots of the app from `public/screenshots/`, each with an alternative text
- what is coming, without dates: a view of their own for tenants (the rent, payments, fault reports and documents) and the new tenant form filled in from the lease
- the free tier (recording on one flat) and Kotivalo Plus (more flats, reminders, more storage), with its price by the year and by the month while it can be bought ("Where Kotivalo Plus is sold") and without a price otherwise, with a link to the guide's Kotivalo Plus page in the page's language
- a link to the user guide in the page's language, and the links to the privacy notice and the terms ("Links to the privacy notice and the terms")

The page SHALL load no account data and call no server function that needs a session. It SHALL use the `page` column width on wide screens and follow the colour scheme as the sign-in page does.

#### Scenario: A visitor sees the front page
- **WHEN** a visitor who is not signed in, with Finnish as the language, opens `/` on a 390 × 844 px screen
- **THEN** the response status is 200, the URL stays `/`, the page has the tagline _Valoa vuokranantajan arkeen_, its heading is the main message (the figures ready for the tax return, also for a flat owned together), and the button _Kirjaudu sisään_ is in view without scrolling

#### Scenario: Signing in from the front page
- **WHEN** a visitor selects _Kirjaudu sisään_ on the front page
- **THEN** `/sign-in` opens at the email step

#### Scenario: The front page in Swedish
- **WHEN** a visitor who has chosen Swedish earlier opens `/` in a browser whose language is English
- **THEN** the front page is in Swedish, and its guide link opens `https://ohje.kotivalo.app/sv/`

#### Scenario: The front page is in Finnish until another language is chosen
- **WHEN** a visitor whose browser language is Swedish, with no `kotivalo_locale` cookie, opens `/`
- **THEN** the front page is in Finnish

#### Scenario: Choosing the language on the front page
- **WHEN** a visitor on the Finnish front page chooses English in the language menu
- **THEN** the front page is in English, and `/sign-in` opened from it is in English

#### Scenario: Opening the demo from the front page
- **WHEN** a visitor opens the Finnish front page
- **THEN** the link _Kokeile demoa_ under the sign-in button points to `https://demo.kotivalo.app/?language=fi`

#### Scenario: The price on the front page
- **WHEN** a visitor with Finnish as the language opens `/`, and Kotivalo Plus can be bought
- **THEN** the section on the free version and Kotivalo Plus has `49,00 €` a year and `4,90 €` a month

#### Scenario: No price while nothing is sold
- **WHEN** a visitor opens `/`, and `PLUS_SALES` is `closed`
- **THEN** the section on the free version and Kotivalo Plus has no price
