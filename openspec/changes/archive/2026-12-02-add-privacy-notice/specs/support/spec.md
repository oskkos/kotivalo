## MODIFIED Requirements

### Requirement: The support address in every email
Every email Kotivalo sends SHALL end with a footer, under the content, in the recipient's language. The footer SHALL give:
- the support address
- links to the privacy notice (`/privacy`) and the terms of use (`/terms`) on the app's origin

The footer SHALL be in both the HTML and the plain-text part. In the HTML the address SHALL be a `mailto:` link and the two pages SHALL be links. In the plain text the pages SHALL be written as full addresses. The sender SHALL stay `noreply@kotivalo.app`, and the email SHALL NOT set a `Reply-To` header.

#### Scenario: The sign-in code email shows the Finnish support address
- **WHEN** a code is requested for `mikko@example.com` on the sign-in page in Finnish
- **THEN** the email's text ends with the support line with `tuki@kotivalo.app`, and the email has no `Reply-To` header

#### Scenario: The invitation email shows the recipient's support address
- **WHEN** Annika, whose language is `fi`, invites `jussi@example.com`, whose account's language is `sv`
- **THEN** the email's text ends with the Swedish support line with `support@kotivalo.app`

#### Scenario: The support address in the HTML is a link
- **WHEN** an email is rendered for a recipient whose language is `en`
- **THEN** its HTML has a link to `mailto:support@kotivalo.app` with the text `support@kotivalo.app`, and the address is escaped like the rest of the content

#### Scenario: The footer links to the privacy notice and the terms
- **WHEN** an email is rendered for a recipient whose language is `fi`, with the app's origin `https://kotivalo.app`
- **THEN** its HTML links to `https://kotivalo.app/privacy` with the text _Tietosuojaseloste_ and to `https://kotivalo.app/terms` with the text _Käyttöehdot_, and its plain text has both addresses
