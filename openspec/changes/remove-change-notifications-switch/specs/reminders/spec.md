## MODIFIED Requirements

### Requirement: Turning email reminders on and off
The account page SHALL have an _Ilmoitukset_ section with a switch, _Muistutukset sähköpostiin_, that turns all of the user's email reminders on or off, and under it the device switch ("Turning push reminders on for a device"). The section SHALL have no other switches. The email switch SHALL be on for every account until the user turns it off. Changing it SHALL be stored on the account at once, with no save button, and SHALL log `reminders.setting_changed` with the new value. When none of the user's flats is covered by Plus ("Flats covered by Plus"), the section SHALL say that reminders and change notifications come with Kotivalo Plus, and both switches SHALL still be shown and work.

#### Scenario: Reminders are on for a new account
- **WHEN** Annika, who has never changed the setting, opens `/account`
- **THEN** the _Ilmoitukset_ section shows _Muistutukset sähköpostiin_ switched on

#### Scenario: Turning reminders off
- **WHEN** Annika switches _Muistutukset sähköpostiin_ off and loads `/account` again
- **THEN** the switch is off, and `reminders.setting_changed` is logged with her user id and `false`

#### Scenario: Without a covered flat the section says reminders come with Plus
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4`, which no one's Plus covers, and opens `/account`
- **THEN** the _Ilmoitukset_ section says that reminders and change notifications come with Kotivalo Plus

#### Scenario: The section has an email switch and a device switch
- **WHEN** Annika opens `/account`
- **THEN** the _Ilmoitukset_ section has two switches, _Muistutukset sähköpostiin_ and under it _Ilmoitukset tähän laitteeseen_

### Requirement: Turning push reminders on for a device
Under the email switch, the _Ilmoitukset_ section SHALL have a switch _Ilmoitukset tähän laitteeseen_ for the browser the page is open in. It SHALL be the one choice for push notifications: a device where it is on gets both push reminders and change notifications ("Who gets a change notification"), and a device where it is off gets neither. It SHALL be off until the user turns it on on that device. Turning it on SHALL first ask the browser for permission to show notifications, only after the user's tap and never on page load, and, once permitted, SHALL store the browser's push subscription for the signed-in user and log `reminders.push_subscribed` with the user id. Turning it off SHALL remove the subscription from the server and the browser and log `reminders.push_unsubscribed`. The switch's help text SHALL say that a notification shows on the lock screen the reminder and the flat's address, or the name of the person who changed the flat's data, the kind of change and the flat's address, but no amounts. A user SHALL have at most 5 devices with push reminders on; turning on a sixth SHALL remove the oldest.

#### Scenario: Turning push reminders on
- **WHEN** Annika, with Plus, opens `/account` on her phone, switches _Ilmoitukset tähän laitteeseen_ on and allows notifications
- **THEN** the switch is on, her phone's subscription is stored for her, `reminders.push_subscribed` is logged with her user id, and loading `/account` again on the phone shows the switch on

#### Scenario: Another device shows its own state
- **WHEN** Annika has turned push reminders on on her phone and opens `/account` on her laptop
- **THEN** the laptop shows _Ilmoitukset tähän laitteeseen_ off

#### Scenario: Turning push reminders off
- **WHEN** Annika switches _Ilmoitukset tähän laitteeseen_ off on her phone
- **THEN** her phone's subscription is removed from the server and the browser, and `reminders.push_unsubscribed` is logged

#### Scenario: Nothing is asked on page load
- **WHEN** Annika, who has never turned push reminders on, opens `/account`
- **THEN** the browser doesn't ask for permission to show notifications

#### Scenario: A sixth device replaces the oldest
- **WHEN** Annika has push reminders on on 5 devices, the oldest turned on `2027-01-01`, and turns them on on a sixth
- **THEN** she has 5 devices with push reminders on, and the one turned on `2027-01-01` is no longer among them
