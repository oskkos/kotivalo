## MODIFIED Requirements

### Requirement: Test inbox for end-to-end tests
When `EMAIL_TRANSPORT` is `capture`, the app SHALL expose a route that returns the emails captured for an address, so browser tests can read sign-in codes. When it is `outbox` (staging), the same route SHALL return that address's emails from the outbox ("Signing in on staging through the outbox"). With any other transport the route SHALL respond 404. The production environment SHALL NOT use the `capture` or the `outbox` transport.

**No Playwright test:** it is test infrastructure; every Playwright sign-in uses it, and Vitest checks that it is closed outside `capture` and `outbox` and that production sends through Resend.

#### Scenario: The test inbox returns captured emails
- **WHEN** `EMAIL_TRANSPORT` is `capture` and a code was sent to `uusi@example.com`
- **THEN** the test inbox for `uusi@example.com` returns that email

#### Scenario: The test inbox reads the outbox on staging
- **WHEN** `EMAIL_TRANSPORT` is `outbox` and a code was sent to `annika.kotivalo.fi@example.com`
- **THEN** the test inbox for `annika.kotivalo.fi@example.com` returns that email

#### Scenario: The test inbox is closed with a real transport
- **WHEN** `EMAIL_TRANSPORT` is `resend`
- **THEN** the test inbox responds 404
