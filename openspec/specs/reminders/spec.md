# reminders Specification

## Purpose
Email reminders for flats covered by Kotivalo Plus (#84): one switch per user on the account page, on by default; four reminders (rent late, tenancy ending, deposit return due, tax season) and who gets each; each sent once inside its window and repeated once a week later while it is open; one daily email per user, grouped by flat, in the user's language with links to the pages that settle each reminder; the daily run's limits within the free plans (emails per run, the email quota, D1's queries); and the record of sent reminders, kept 60 days. Web Push comes later (#193).
## Requirements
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

### Requirement: The rent late email reminder
A tenancy's month SHALL have a rent late reminder from the day after the month's due date ("The rent status of a month") while the month is late or partly paid. It SHALL NOT be sent first more than 30 days after the due date. A month with nothing to pay or no rent set SHALL have none. The reminder SHALL show the flat, the tenant, the month, the amount missing and the due date, and SHALL link to the month's payments page.

**No Playwright test:** decided by the scheduled run, which no page shows; the browser sees only the email, covered by "The daily reminder email".

#### Scenario: Rent unpaid the day after the due date
- **WHEN** Mikko Lehtinen's tenancy of `Koivupolku 7 A 4` has a rent of 89000 cents due on the 5th, and nothing is paid for January 2027 on `2027-01-06`
- **THEN** the run of `2027-01-06` has a rent late reminder for January 2027 with 89000 cents missing and the due date `2027-01-05`

#### Scenario: Nothing on the due date itself
- **WHEN** nothing is paid for January 2027 on `2027-01-05`, the due date
- **THEN** the run of `2027-01-05` has no rent late reminder

#### Scenario: A partly paid month shows what is missing
- **WHEN** 50000 cents of the 89000 cents of January 2027 are paid on `2027-01-06`
- **THEN** the run of `2027-01-06` has a rent late reminder with 39000 cents missing

#### Scenario: A paid month has no reminder
- **WHEN** 89000 cents of January 2027 are paid on `2027-01-07`
- **THEN** the run of `2027-01-08` has no rent late reminder for January 2027

#### Scenario: An old unpaid month is not mailed
- **WHEN** Annika gets Plus on `2027-03-10`, and the rent of January 2027, due `2027-01-05`, is still unpaid
- **THEN** the run of `2027-03-10` has no rent late reminder for January 2027, and the rent of March 2027, due `2027-03-05` and unpaid, has one

### Requirement: The tenancy ending email reminder
A tenancy SHALL have a tenancy ending reminder from 14 days before its last rent day until that day: a fixed-term tenancy's end date, or the last rent day of a tenancy that has been ended. The reminder SHALL show the flat, the tenant and the last rent day, and SHALL link to the Tenancy page. It SHALL NOT be repeated. When the last rent day changes, the new day SHALL have a reminder of its own.

**No Playwright test:** decided by the scheduled run, which no page shows; the browser sees only the email, covered by "The daily reminder email".

#### Scenario: Fourteen days before the last rent day
- **WHEN** Mikko Lehtinen's fixed-term tenancy ends on `2027-03-31`
- **THEN** the run of `2027-03-16` has no tenancy ending reminder, and the run of `2027-03-17` has one with the last rent day `2027-03-31`

#### Scenario: An ending recorded inside the fourteen days
- **WHEN** on `2027-03-25` an owner ends Mikko Lehtinen's open-ended tenancy with the last rent day `2027-03-31`
- **THEN** the run of `2027-03-26` has a tenancy ending reminder with the last rent day `2027-03-31`

#### Scenario: A moved last rent day is reminded again
- **WHEN** the tenancy ending reminder for `2027-03-31` was sent on `2027-03-17`, and on `2027-03-20` the ending is corrected to `2027-04-30`
- **THEN** the run of `2027-04-16` has a tenancy ending reminder with the last rent day `2027-04-30`

### Requirement: The deposit return email reminder
A tenancy with a deposit above 0 SHALL have a deposit return reminder from the day after its last rent day until the return deadline, the last rent day plus 14 days ("The deposit return reminder"), while no return is recorded. The reminder SHALL show the flat, the tenant, the deposit and the deadline, and SHALL link to the deposit return page.

**No Playwright test:** decided by the scheduled run, which no page shows; the browser sees only the email, covered by "The daily reminder email".

#### Scenario: A deposit not returned after the tenancy ended
- **WHEN** Mikko Lehtinen's tenancy with a deposit of 178000 cents ended on `2027-03-31`, and no return is recorded on `2027-04-01`
- **THEN** the run of `2027-04-01` has a deposit return reminder with 178000 cents and the deadline `2027-04-14`

#### Scenario: A recorded return has no reminder
- **WHEN** the return of Mikko Lehtinen's deposit is recorded on `2027-04-01`
- **THEN** the run of `2027-04-02` has no deposit return reminder for it

#### Scenario: A tenancy without a deposit has no reminder
- **WHEN** a tenancy with no deposit ended on `2027-03-31`
- **THEN** the run of `2027-04-01` has no deposit return reminder for it

### Requirement: The tax season email reminder
On 1 April, each user SHALL have a tax season reminder for each flat in which they had a share above 0 % on some day of the previous year, when the flat is covered by Plus on the day of the run, the user has access to it, hasn't archived it and has the channel on ("Who gets a flat's reminders"). It SHALL NOT be sent first after 30 April. It SHALL say that the previous year's form 7H figures are ready, and SHALL link to the flat's form 7H page for that year. It SHALL NOT be repeated. A former owner without access SHALL NOT get it.

**No Playwright test:** decided by the scheduled runs, which no page shows; the browser sees only the email and the notification, covered by "The daily reminder email" and "The reminder notification".

#### Scenario: Form 7H figures on 1 April
- **WHEN** Annika has Plus and owned `Koivupolku 7 A 4` all of 2026
- **THEN** the run of `2027-04-01` has a tax season reminder for `Koivupolku 7 A 4` and the year 2026, and the run of `2027-03-31` has none

#### Scenario: A share that ended during the year
- **WHEN** Jussi owned 5000 basis points of `Koivupolku 7 A 4` until `2026-06-30` and has been a member with 0 since, and Annika's Plus covers the flat
- **THEN** the run of `2027-04-01` has a tax season reminder for Jussi for the year 2026

#### Scenario: Plus from mid-April
- **WHEN** Annika gets Plus on `2027-04-12` and owned `Koivupolku 7 A 4` in 2026
- **THEN** the run of `2027-04-12` has the tax season reminder for the year 2026, and a Plus begun on `2027-05-02` gives none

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

### Requirement: The daily reminder email
A run SHALL send each user at most one email: their reminders of the day, from every flat, grouped by flat with the flat's address, in the language stored on the account and with amounts and dates formatted for it. A repeated reminder SHALL be marked as a repeat. The email SHALL say why it was sent and that reminders can be turned off on the account page, with a link to it. A user with no reminder to send that day SHALL get no email. Each email sent SHALL log `reminders.sent` with the user id and the number of reminders, and no names, addresses or amounts.

#### Scenario: Two flats in one email
- **WHEN** on `2027-01-06` Annika, with Plus, has a rent late reminder on `Koivupolku 7 A 4` and a tenancy ending reminder on `Kuusikuja 3 B 12`
- **THEN** the run of `2027-01-06` sends her one email with both flats, each with its reminder and a link to its page

#### Scenario: The email follows the user's language
- **WHEN** Annika's language is `sv` and she has a rent late reminder of 39000 cents due `2027-01-05`
- **THEN** her email is in Swedish and shows `390,00 €` and `5.1.2027`

#### Scenario: No email without reminders
- **WHEN** Annika has Plus and nothing to be reminded of on `2027-01-06`
- **THEN** the run of `2027-01-06` sends her no email

#### Scenario: The email links to turning reminders off
- **WHEN** Annika gets a reminder email
- **THEN** it has a link to `/account`, and opening it shows the _Ilmoitukset_ section

### Requirement: Limits of the daily reminder run
The reminders SHALL be sent once a day by the scheduled job, after the expired data is deleted ("Sign-in data is kept only as long as it is needed"), on the date in Finland. A run SHALL send at most 40 emails, the users whose earliest reminder arose first going first; the users left over SHALL get theirs on the next run while the reminders are in their windows. When the email provider's quota is used up, the run SHALL stop and log `reminders.quota_reached` at `warn`. An email that can't be built SHALL be logged as `reminders.build_failed` at `error` with the error, because it is a bug. Any other failed email SHALL be logged as `reminders.send_failed` at `warn`. Neither SHALL stop the run. The run SHALL log `reminders.run_completed` with the numbers of emails sent and users left over. A failure of the run itself SHALL be logged as `reminders.run_failed` at `error` and SHALL NOT keep the cleanup from running.

**No Playwright test:** the scheduled job and the email provider's failures aren't reachable from a browser.

#### Scenario: Forty emails a run
- **WHEN** 45 users have reminders on `2027-01-06`
- **THEN** the run of `2027-01-06` sends 40 emails and logs 5 users left over, and the run of `2027-01-07` sends the other 5 their reminders

#### Scenario: The quota stops the run
- **WHEN** the email provider answers that the quota is used up on the third email of a run
- **THEN** the run sends no more, logs `reminders.quota_reached`, and the third user's reminders count as not sent

#### Scenario: One failed email doesn't stop the others
- **WHEN** the email to the second of three users is rejected
- **THEN** the first and third get theirs, `reminders.send_failed` is logged with the second user's id, and the second user's reminders count as not sent

### Requirement: The record of sent reminders
Kotivalo SHALL record each reminder sent, per channel: the user, the flat, the channel, the kind, what it was about, and the dates it was first sent and repeated, so no channel sends a reminder twice. The daily run SHALL delete a record 60 days after the reminder was first sent; by then its window and repeat are over. Deleting a flat SHALL delete its records.

**No Playwright test:** the record isn't shown in the app.

#### Scenario: An old record is deleted
- **WHEN** a reminder was first sent on `2027-01-06`
- **THEN** its record is kept by the run of `2027-03-06` and deleted by the run of `2027-03-07`

#### Scenario: A deleted record doesn't send the reminder again
- **WHEN** the rent late reminder for January 2027 was sent on `2027-01-06`, its record is deleted on `2027-03-07`, and the month is still unpaid
- **THEN** the run of `2027-03-07` doesn't send it, because it is past its window

#### Scenario: Each channel has its own record
- **WHEN** the email run of `2027-01-06` sent Annika the rent late reminder for January 2027, and the push run of `2027-01-06` sent it to her phone
- **THEN** there is one record for email and one for push, each first sent on `2027-01-06`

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

### Requirement: Push subscriptions only to known push services
Kotivalo SHALL store a push subscription only when its address is an `https` address of a known push service: Google's, Mozilla's, Apple's or Microsoft's. Any other subscription SHALL be refused with `push_service_unknown` and nothing stored, so the Worker never sends requests to an address a user chose. A subscription whose keys aren't a browser's, an uncompressed P-256 public key (65 bytes, the first `0x04`) and a 16-byte secret, SHALL be refused with `unexpected`, logged as `reminders.push_refused` (`keys_malformed`), and nothing stored. A subscription whose push service answers that it is gone (404 or 410), or whose keys the run can't encrypt for, SHALL be deleted and logged as `reminders.push_subscription_gone` with the user id.

**No Playwright test:** a browser's push service always passes; an unknown address can only be sent to the server function directly, and the push service's answers come from the scheduled run.

#### Scenario: A subscription to another address is refused
- **WHEN** a request to store Annika's subscription gives the address `https://attacker.example/push`
- **THEN** it is refused with `push_service_unknown`, and no subscription is stored

#### Scenario: A subscription to a known push service is stored
- **WHEN** a request to store Annika's subscription gives an address on `fcm.googleapis.com`
- **THEN** the subscription is stored for her

#### Scenario: A gone subscription is deleted
- **WHEN** the push run sends Annika's phone a notification and its push service answers 410
- **THEN** the phone's subscription is deleted, `reminders.push_subscription_gone` is logged with her user id, and the reminder counts as not sent by push unless another of her devices accepted it

#### Scenario: A subscription with malformed keys is refused
- **WHEN** a request to store Annika's subscription on `fcm.googleapis.com` gives a `p256dh` that isn't 65 bytes from `0x04`, or an `auth` that isn't 16 bytes
- **THEN** it is refused with `unexpected`, `reminders.push_refused` is logged with `keys_malformed`, and no subscription is stored

#### Scenario: A subscription whose keys can't be used is deleted
- **WHEN** the push run, with room for one push message, comes to Annika's stored device whose keys can't be encrypted for, before Jussi's
- **THEN** her device's subscription is deleted without a request to its push service, and the next day's run sends Jussi's notification

### Requirement: The reminder notification
A push run SHALL send each user at most one notification, to each of their devices with push reminders on: their reminders of the day from every flat, in the language stored on the account. With one reminder, the notification SHALL show its kind and the flat's address. With several, it SHALL show their number and a line for each with its kind and the flat's address. It SHALL show no tenant names and no amounts. A repeated reminder SHALL be marked as a repeat. Selecting the notification SHALL open the page of its first reminder in the app, the same page the email links to. A new notification SHALL replace the previous one on the device. Each notification sent SHALL log `reminders.push_sent` with the user id, the number of reminders and the number of devices, and no names, addresses or amounts.

#### Scenario: One reminder
- **WHEN** on `2027-01-06` Annika, with Plus and push reminders on on her phone, has a rent late reminder on `Koivupolku 7 A 4`
- **THEN** the push run of `2027-01-06` sends her phone a notification showing _Vuokra myöhässä_ and `Koivupolku 7 A 4`, without Mikko Lehtinen's name or the amount, that opens the month's payments page

#### Scenario: Two flats in one notification
- **WHEN** on `2027-01-06` Annika has a rent late reminder on `Koivupolku 7 A 4` and a tenancy ending reminder on `Kuusikuja 3 B 12`
- **THEN** the push run of `2027-01-06` sends her one notification showing 2 reminders, with a line for each flat

#### Scenario: The notification follows the user's language
- **WHEN** Annika's language is `sv` and she has a rent late reminder on `Koivupolku 7 A 4`
- **THEN** her notification is in Swedish

#### Scenario: No notification without reminders
- **WHEN** Annika has push reminders on and nothing to be reminded of on `2027-01-06`
- **THEN** the push run of `2027-01-06` sends her no notification

#### Scenario: Every device gets the notification
- **WHEN** Annika has push reminders on on her phone and her laptop, and a rent late reminder on `2027-01-06`
- **THEN** the push run of `2027-01-06` sends the notification to both, and logs `reminders.push_sent` with 1 reminder and 2 devices

### Requirement: Limits of the push reminder run
The push reminders SHALL be sent once a day by a scheduled job of their own at 12:00 Finnish time (10:00 UTC, so 13:00 in summer), on the date in Finland. A run SHALL send at most 20 push messages, one per device, the users whose earliest reminder arose first going first, and SHALL send all of a user's devices or none of them; the users left over SHALL get theirs on the next run while the reminders are in their windows. The run SHALL delete the push records older than 60 days ("The record of sent reminders"). A message the push service refuses as too many requests or with a server error SHALL be logged as `reminders.push_failed` at `warn`; a message refused as malformed or unauthorised SHALL be logged as `reminders.push_failed` at `error`, because it is a bug or a wrong key. Neither SHALL stop the run. The run SHALL log `reminders.push_run_completed` with the numbers of notifications sent, devices and users left over. A failure of the run itself SHALL be logged as `reminders.push_run_failed` at `error`.

**No Playwright test:** the scheduled job and the push services' answers aren't reachable from a browser.

#### Scenario: Twenty push messages a run
- **WHEN** 19 users with one device each and one user with two devices have reminders on `2027-01-06`, the user with two devices arising last
- **THEN** the push run of `2027-01-06` sends 19 notifications, leaves the user with two devices over, and the run of `2027-01-07` sends theirs to both devices

#### Scenario: A failed push doesn't stop the others
- **WHEN** the push service answers 503 to the second of three users' notifications
- **THEN** the first and third get theirs, `reminders.push_failed` is logged at `warn` with the second user's id, and the second user's reminders count as not sent by push

#### Scenario: The push run at noon
- **WHEN** the scheduled job of 10:00 UTC on `2027-01-06` runs
- **THEN** it sends the push reminders of `2027-01-06` and no emails, and the job of 03:00 UTC sends the emails and no push messages

