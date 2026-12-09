# reminders Specification

## Purpose
Email reminders for flats covered by Kotivalo Plus (#84): one switch per user on the account page, on by default; four reminders (rent late, tenancy ending, deposit return due, tax season) and who gets each; each sent once inside its window and repeated once a week later while it is open; one daily email per user, grouped by flat, in the user's language with links to the pages that settle each reminder; the daily run's limits within the free plans (emails per run, the email quota, D1's queries); and the record of sent reminders, kept 60 days. Web Push comes later (#193).
## Requirements
### Requirement: Turning email reminders on and off
The account page SHALL have an _Ilmoitukset_ section with one switch, _Muistutukset sähköpostiin_, that turns all of the user's email reminders on or off. It SHALL be on for every account until the user turns it off. Changing it SHALL be stored on the account at once, with no save button, and SHALL log `reminders.setting_changed` with the new value. When none of the user's flats is covered by Plus ("Flats covered by Plus"), the section SHALL say that reminders come with Kotivalo Plus, and the switch SHALL still be shown and work.

#### Scenario: Reminders are on for a new account
- **WHEN** Annika, who has never changed the setting, opens `/account`
- **THEN** the _Ilmoitukset_ section shows _Muistutukset sähköpostiin_ switched on

#### Scenario: Turning reminders off
- **WHEN** Annika switches _Muistutukset sähköpostiin_ off and loads `/account` again
- **THEN** the switch is off, and `reminders.setting_changed` is logged with her user id and `false`

#### Scenario: Without a covered flat the section says reminders come with Plus
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4`, which no one's Plus covers, and opens `/account`
- **THEN** the _Ilmoitukset_ section says that reminders come with Kotivalo Plus

### Requirement: Who gets a flat's reminders
A flat's rent late, tenancy ending and deposit return reminders SHALL go to each user who, on the day of the run:
- owns the flat with a share above 0 %,
- has not archived it,
- has _Muistutukset sähköpostiin_ on,
- and whose account is not deleted,

when the flat is covered by Plus on that day ("Flats covered by Plus"). A member with a 0 % share SHALL NOT get them. A flat that Plus doesn't cover SHALL get no reminders, also while it is read-only ("Flats over the free tier's limit"). The tax season reminder follows its own rule ("The tax season email reminder").

**No Playwright test:** decided by the scheduled run, which no page shows; the browser sees only the email, covered by "The daily reminder email".

#### Scenario: Every owner of a covered flat gets its reminders
- **WHEN** Annika has Plus and owns 6000 basis points of `Koivupolku 7 A 4`, Jussi, without Plus, owns 4000, Liisa is a member with 0, and the rent of January 2027 is late on `2027-01-06`
- **THEN** the run of `2027-01-06` sends the rent late reminder to Annika and Jussi, and not to Liisa

#### Scenario: A flat Plus doesn't cover gets no reminders
- **WHEN** neither owner of `Koivupolku 7 A 4` has Plus, and its rent of January 2027 is late on `2027-01-06`
- **THEN** the run of `2027-01-06` sends no reminder about it

#### Scenario: An owner who turned reminders off gets none
- **WHEN** Annika has Plus and owns `Koivupolku 7 A 4` with Jussi, Jussi has turned _Muistutukset sähköpostiin_ off, and its rent of January 2027 is late on `2027-01-06`
- **THEN** the run of `2027-01-06` sends the reminder to Annika only

#### Scenario: An archived flat gets no reminders for the user who archived it
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` with Jussi and has archived it, and its rent of January 2027 is late on `2027-01-06`
- **THEN** the run of `2027-01-06` sends the reminder to Jussi only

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
On 1 April, each user SHALL have a tax season reminder for each flat in which they had a share above 0 % on some day of the previous year, when the flat is covered by Plus on the day of the run, the user has access to it, hasn't archived it and has _Muistutukset sähköpostiin_ on. It SHALL NOT be sent first after 30 April. It SHALL say that the previous year's form 7H figures are ready, and SHALL link to the flat's form 7H page for that year. It SHALL NOT be repeated. A former owner without access SHALL NOT get it.

**No Playwright test:** decided by the scheduled run, which no page shows; the browser sees only the email, covered by "The daily reminder email".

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
A reminder SHALL be sent on the first run, within its window, on which its situation holds and the user gets the flat's reminders. It SHALL be sent to each user once. A rent late or deposit return reminder still open 7 days after it was first sent SHALL be sent once more, on the first run from that day, marked as a repeat; it SHALL NOT be sent a third time. A reminder whose email failed SHALL count as not sent.

**No Playwright test:** decided by the scheduled run, which no page shows; the browser sees only the email, covered by "The daily reminder email".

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
Kotivalo SHALL record each reminder sent: the user, the flat, the kind, what it was about, and the dates it was first sent and repeated, so no reminder is sent twice. The daily run SHALL delete a record 60 days after the reminder was first sent; by then its window and repeat are over. Deleting a flat SHALL delete its records.

**No Playwright test:** the record isn't shown in the app.

#### Scenario: An old record is deleted
- **WHEN** a reminder was first sent on `2027-01-06`
- **THEN** its record is kept by the run of `2027-03-06` and deleted by the run of `2027-03-07`

#### Scenario: A deleted record doesn't send the reminder again
- **WHEN** the rent late reminder for January 2027 was sent on `2027-01-06`, its record is deleted on `2027-03-07`, and the month is still unpaid
- **THEN** the run of `2027-03-07` doesn't send it, because it is past its window

