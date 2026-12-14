## MODIFIED Requirements

### Requirement: Turning email reminders on and off
The account page SHALL have an _Ilmoitukset_ section with a switch, _Muistutukset sähköpostiin_, that turns all of the user's email reminders on or off, under it the change notifications switch ("Turning change notifications on and off"), and under that the device switch ("Turning push reminders on for a device"). The email switch SHALL be on for every account until the user turns it off. Changing it SHALL be stored on the account at once, with no save button, and SHALL log `reminders.setting_changed` with the new value. When none of the user's flats is covered by Plus ("Flats covered by Plus"), the section SHALL say that reminders and change notifications come with Kotivalo Plus, and all three switches SHALL still be shown and work.

#### Scenario: Reminders are on for a new account
- **WHEN** Annika, who has never changed the setting, opens `/account`
- **THEN** the _Ilmoitukset_ section shows _Muistutukset sähköpostiin_ switched on

#### Scenario: Turning reminders off
- **WHEN** Annika switches _Muistutukset sähköpostiin_ off and loads `/account` again
- **THEN** the switch is off, and `reminders.setting_changed` is logged with her user id and `false`

#### Scenario: Without a covered flat the section says reminders come with Plus
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4`, which no one's Plus covers, and opens `/account`
- **THEN** the _Ilmoitukset_ section says that reminders and change notifications come with Kotivalo Plus

### Requirement: Who gets a flat's reminders
Reminders SHALL go by two channels: email, to a user with _Muistutukset sähköpostiin_ on, and push, to a user with at least one device whose _Ilmoitukset tähän laitteeseen_ is on. Each channel SHALL decide on its own. A flat's rent late, tenancy ending and deposit return reminders SHALL go by a channel to each user who, on the day of the channel's run:
- owns the flat with a share above 0 %, or is its member with recording rights ("Granting recording rights to a member"),
- has not archived it,
- has the channel on,
- and whose account is not deleted,

when the flat is covered by Plus on that day ("Flats covered by Plus"). A member with a 0 % share and without recording rights SHALL NOT get them. A flat that Plus doesn't cover SHALL get no reminders, also while it is read-only ("Flats over the free tier's limit"). The tax season reminder follows its own rule ("The tax season email reminder").

**No Playwright test:** decided by the scheduled runs, which no page shows; the browser sees only the email and the notification, covered by "The daily reminder email" and "The reminder notification".

#### Scenario: Every owner of a covered flat gets its reminders
- **WHEN** Annika has Plus and owns 6000 basis points of `Koivupolku 7 A 4`, Jussi, without Plus, owns 4000, Liisa is a member with 0 and without recording rights, and the rent of January 2027 is late on `2027-01-06`
- **THEN** the run of `2027-01-06` sends the rent late reminder to Annika and Jussi, and not to Liisa

#### Scenario: A member with recording rights gets the reminders
- **WHEN** Annika has Plus and owns `Koivupolku 7 A 4` alone, Liisa is its member with recording rights and _Muistutukset sähköpostiin_ on, and the rent of January 2027 is late on `2027-01-06`
- **THEN** the run of `2027-01-06` sends the rent late reminder to Annika and Liisa

#### Scenario: A flat Plus doesn't cover gets no reminders
- **WHEN** neither owner of `Koivupolku 7 A 4` has Plus, and its rent of January 2027 is late on `2027-01-06`
- **THEN** the run of `2027-01-06` sends no reminder about it

#### Scenario: An owner who turned reminders off gets none
- **WHEN** Annika has Plus and owns `Koivupolku 7 A 4` with Jussi, Jussi has turned _Muistutukset sähköpostiin_ off and has no device with reminders on, and its rent of January 2027 is late on `2027-01-06`
- **THEN** the runs of `2027-01-06` send the reminder to Annika only

#### Scenario: An archived flat gets no reminders for the user who archived it
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` with Jussi and has archived it, and its rent of January 2027 is late on `2027-01-06`
- **THEN** the run of `2027-01-06` sends the reminder to Jussi only

#### Scenario: Push without email
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4`, has turned _Muistutukset sähköpostiin_ off and has her phone's _Ilmoitukset tähän laitteeseen_ on, and its rent of January 2027 is late on `2027-01-06`
- **THEN** the email run of `2027-01-06` sends her nothing, and the push run of `2027-01-06` sends her phone the rent late reminder

#### Scenario: Both channels
- **WHEN** Annika has both switches on, and the rent of January 2027 of `Koivupolku 7 A 4` is late on `2027-01-06`
- **THEN** the email run and the push run of `2027-01-06` each send her the rent late reminder

### Requirement: Each reminder is sent once and repeated once
A reminder SHALL be sent by a channel on the first run of that channel, within the reminder's window, on which its situation holds and the user gets the flat's reminders by that channel. Each channel SHALL send it to each user once, whatever the other channel did. A rent late or deposit return reminder still open 7 days after a channel first sent it SHALL be sent once more by that channel, on its first run from that day, marked as a repeat; it SHALL NOT be sent a third time. A reminder whose email failed, or whose notification no device's push service accepted, SHALL count as not sent by that channel.

**No Playwright test:** decided by the scheduled runs, which no page shows; the browser sees only the email and the notification, covered by "The daily reminder email" and "The reminder notification".

#### Scenario: A second run on the same day sends nothing new
- **WHEN** the run of `2027-01-06` sent Annika the rent late reminder for January 2027, and the run is started again on `2027-01-06`
- **THEN** the second run sends Annika nothing

#### Scenario: Still unpaid a week later
- **WHEN** the rent late reminder for January 2027 was first sent on `2027-01-06`, and the month is still unpaid
- **THEN** the run of `2027-01-13` sends it again marked as a repeat, and the runs of `2027-01-07` to `2027-01-12` and from `2027-01-14` on don't send it

#### Scenario: Paid before the repeat
- **WHEN** the rent late reminder for January 2027 was first sent on `2027-01-06`, and the month is paid on `2027-01-10`
- **THEN** the run of `2027-01-13` doesn't send it

#### Scenario: Turning reminders on later sends what is still in its window
- **WHEN** Annika turns reminders on on `2027-01-10`, and the rent of January 2027, due `2027-01-05`, is unpaid
- **THEN** the run of `2027-01-11` sends her the rent late reminder for January 2027

#### Scenario: A device turned on later still gets the reminder by push
- **WHEN** the email run of `2027-01-06` sent Annika the rent late reminder for January 2027, and she turns her phone's _Ilmoitukset tähän laitteeseen_ on on `2027-01-08` while the month is unpaid
- **THEN** the push run of `2027-01-08` sends it to her phone, as a first send, and the email run of `2027-01-08` doesn't send it

### Requirement: Turning push reminders on for a device
Under the email and change notifications switches, the _Ilmoitukset_ section SHALL have a switch _Ilmoitukset tähän laitteeseen_ for the browser the page is open in. One device's switch SHALL carry both push reminders and change notifications ("Who gets a change notification"). It SHALL be off until the user turns it on on that device. Turning it on SHALL first ask the browser for permission to show notifications, only after the user's tap and never on page load, and, once permitted, SHALL store the browser's push subscription for the signed-in user and log `reminders.push_subscribed` with the user id. Turning it off SHALL remove the subscription from the server and the browser and log `reminders.push_unsubscribed`. The switch's help text SHALL say that a notification shows on the lock screen the reminder and the flat's address, or the name of the person who changed the flat's data, the kind of change and the flat's address, but no amounts. A user SHALL have at most 5 devices with push reminders on; turning on a sixth SHALL remove the oldest.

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

### Requirement: A browser that can't receive push reminders
When the browser can't receive push notifications, the device switch SHALL be disabled and the section SHALL say so, adding that on an iPhone or iPad they work once Kotivalo is added to the home screen. When the user has denied notifications for Kotivalo, the switch SHALL be off and disabled, and the section SHALL say that notifications are blocked and can be allowed in the browser's or the phone's settings. The email switch SHALL work in both cases.

#### Scenario: A browser without push
- **WHEN** Annika opens `/account` in a browser that has no push notifications
- **THEN** _Ilmoitukset tähän laitteeseen_ is disabled, and the section says the browser can't show notifications and that on an iPhone or iPad they work once Kotivalo is added to the home screen

#### Scenario: Notifications denied
- **WHEN** Annika has denied notifications for Kotivalo in the browser and opens `/account`
- **THEN** _Ilmoitukset tähän laitteeseen_ is off and disabled, and the section says notifications are blocked and can be allowed in the settings

#### Scenario: Denying the permission when asked
- **WHEN** Annika switches _Ilmoitukset tähän laitteeseen_ on and denies the browser's permission request
- **THEN** the switch stays off, no subscription is stored, and the section says notifications are blocked

### Requirement: Push reminders on a shared device
A push subscription SHALL belong to the account that was signed in when it was made. Signing out SHALL remove the browser's subscription from the server and the browser before the session ends. Signing in on a browser whose subscription belongs to another account SHALL remove that subscription, so the browser gets no notifications for the previous account, and the new account's device switch SHALL be off.

#### Scenario: Signing out turns the device's push reminders off
- **WHEN** Annika has push reminders on on a tablet and signs out on it
- **THEN** the tablet's subscription is removed, and the next push run sends the tablet nothing for Annika

#### Scenario: Another account signs in on the device
- **WHEN** Annika's session on a tablet with push reminders on has expired, and Jussi signs in on the tablet
- **THEN** Annika's subscription on the tablet is removed, and Jussi's `/account` on the tablet shows _Ilmoitukset tähän laitteeseen_ off

#### Scenario: The same account signs in again
- **WHEN** Annika's session on her phone with push reminders on has expired, and she signs in again on the phone
- **THEN** her phone's subscription stays, and `/account` shows _Ilmoitukset tähän laitteeseen_ on
