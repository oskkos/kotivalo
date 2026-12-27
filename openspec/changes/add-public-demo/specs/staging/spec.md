## MODIFIED Requirements

### Requirement: The test hooks are open only where no email is sent
The test hooks (the test inbox, `POST /api/test/terms-version`, `POST /api/test/plus`, `POST /api/test/reminders` and the `x-test-client-ip` and `x-test-demo` headers, the latter of which plays the demo for one request) SHALL be open when `EMAIL_TRANSPORT` is `capture` or `outbox`, and closed (404, the header ignored) with `resend` and with `off`, the open demo's transport, which sends nothing either but is open to everyone. The captured pushes (`GET /api/test/push`) SHALL be closed in the demo too.

**No Playwright test:** a gate on the configuration; Vitest Workers tests call the hooks with each transport. Every Playwright test uses them with `capture`.

#### Scenario: The Plus hook answers on staging
- **WHEN** `EMAIL_TRANSPORT` is `outbox` and `POST /api/test/plus?email=annika.kotivalo.fi@example.com` is called
- **THEN** it responds 204 and Annika holds Kotivalo Plus

#### Scenario: The test hooks are closed in production
- **WHEN** `EMAIL_TRANSPORT` is `resend`
- **THEN** each test hook responds 404, and `x-test-client-ip` does not change the client IP used for the limits

#### Scenario: The test hooks are closed in the demo
- **WHEN** `EMAIL_TRANSPORT` and `PUSH_TRANSPORT` are `off`
- **THEN** each test hook responds 404, and `x-test-client-ip` and `x-test-demo` change nothing
