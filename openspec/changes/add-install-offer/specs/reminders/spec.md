## MODIFIED Requirements

### Requirement: A browser that can't receive push reminders
When the browser can't receive push notifications, the device switch SHALL be disabled and the section SHALL say so, adding that on an iPhone or iPad they work once Kotivalo is added to the home screen. On an iPhone or iPad (the platform iOS of "How Kotivalo can be installed on a device"), the note SHALL end with a link, _Näin asennat Kotivalon_, that opens the install instructions ("Install instructions for iPhone and iPad"). When the user has denied notifications for Kotivalo, the switch SHALL be off and disabled, and the section SHALL say that notifications are blocked and can be allowed in the browser's or the phone's settings. The email switch SHALL work in both cases.

#### Scenario: A browser without push
- **WHEN** Annika opens `/account` in a browser that has no push notifications
- **THEN** _Ilmoitukset tähän laitteeseen_ is disabled, and the section says the browser can't show notifications and that on an iPhone or iPad they work once Kotivalo is added to the home screen

#### Scenario: Notifications denied
- **WHEN** Annika has denied notifications for Kotivalo in the browser and opens `/account`
- **THEN** _Ilmoitukset tähän laitteeseen_ is off and disabled, and the section says notifications are blocked and can be allowed in the settings

#### Scenario: Denying the permission when asked
- **WHEN** Annika switches _Ilmoitukset tähän laitteeseen_ on and denies the browser's permission request
- **THEN** the switch stays off, no subscription is stored, and the section says notifications are blocked

#### Scenario: The note links to the install instructions on an iPhone
- **WHEN** Annika opens `/account` on an iPhone in Safari, which has no push notifications, and selects _Näin asennat Kotivalon_ in the note
- **THEN** the install instructions open

#### Scenario: No install link in the note on a computer
- **WHEN** Annika opens `/account` in a browser on a computer that has no push notifications
- **THEN** the note has no _Näin asennat Kotivalon_ link
