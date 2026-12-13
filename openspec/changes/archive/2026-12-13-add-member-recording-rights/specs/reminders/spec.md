## MODIFIED Requirements

### Requirement: Who gets a flat's reminders
Reminders SHALL go by two channels: email, to a user with _Muistutukset sähköpostiin_ on, and push, to a user with at least one device whose _Muistutukset tähän laitteeseen_ is on. Each channel SHALL decide on its own. A flat's rent late, tenancy ending and deposit return reminders SHALL go by a channel to each user who, on the day of the channel's run:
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
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4`, has turned _Muistutukset sähköpostiin_ off and has her phone's _Muistutukset tähän laitteeseen_ on, and its rent of January 2027 is late on `2027-01-06`
- **THEN** the email run of `2027-01-06` sends her nothing, and the push run of `2027-01-06` sends her phone the rent late reminder

#### Scenario: Both channels
- **WHEN** Annika has both switches on, and the rent of January 2027 of `Koivupolku 7 A 4` is late on `2027-01-06`
- **THEN** the email run and the push run of `2027-01-06` each send her the rent late reminder
