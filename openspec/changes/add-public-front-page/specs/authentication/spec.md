## MODIFIED Requirements

### Requirement: Pages for signed-in users only
The app's pages SHALL require a signed-in user, except `/sign-in`, `/privacy`, `/terms` and the front page at `/`, which a visitor who is not signed in gets instead of the flats list ("The public front page"). A visitor who is not signed in SHALL be redirected to `/sign-in` from every other page. A signed-in user who opens `/sign-in` SHALL be redirected to `/`.

#### Scenario: A visitor is sent to sign in
- **WHEN** a visitor who is not signed in opens `/statistics`
- **THEN** they are redirected to `/sign-in`

#### Scenario: A signed-in user skips the sign-in page
- **WHEN** a signed-in user opens `/sign-in`
- **THEN** they are redirected to `/`

### Requirement: Signing out
A signed-in user SHALL be able to sign out from the account page. Signing out SHALL end the session on the server, not only in the browser.

#### Scenario: Signing out ends the session
- **WHEN** a signed-in user selects Sign out on `/account`
- **THEN** they land on `/sign-in`, opening `/` again shows the front page, and opening `/statistics` redirects to `/sign-in`

#### Scenario: A signed-out session cookie no longer works
- **WHEN** a user signs out and a request is then made with their earlier session cookie
- **THEN** the request is treated as not signed in
