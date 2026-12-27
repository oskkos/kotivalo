## ADDED Requirements

### Requirement: Plus granted for a limited time
Plus granted by hand ("Holding Kotivalo Plus") SHALL be able to have an end, a point in time. The daily cleanup ("Sign-in data is kept only as long as it is needed") SHALL remove a grant whose end has passed, and the user SHALL then be on the free tier. Until that run the user SHALL have Plus, so a grant lasts at least until its end and at most a day longer. The end SHALL NOT delete anything the user has recorded or uploaded.

The cleanup SHALL NOT remove a grant whose end is still ahead, a grant without an end, or Plus from a paid subscription. It SHALL log the number of grants it removed as `plus` in `privacy.expired_data_deleted`.

When a paid subscription gives Plus to a user whose grant has an end ("Plus follows the paid subscription"), the paid Plus SHALL replace the grant, so that the grant's end doesn't remove it. A grant without an end SHALL stay as it is.

The user's data export SHALL have the date the grant ends.

**No Playwright test:** the grant is made in the database by an operator and ends in a scheduled job, neither of them in a page; Workers tests cover it.

#### Scenario: A grant ends in the first cleanup after its end
- **WHEN** Annika's grant ends at `2027-02-10T12:00:00Z`, and the daily cleanup runs at `2027-02-11T03:00:00Z`
- **THEN** Annika is on the free tier on her next request, her flats and entries are unchanged, and `privacy.expired_data_deleted` is logged with `plus` 1

#### Scenario: A grant whose end is ahead stays
- **WHEN** Annika's grant ends at `2027-02-10T12:00:00Z`, and the daily cleanup runs at `2027-02-10T03:00:00Z`
- **THEN** Annika still has Plus

#### Scenario: A grant without an end stays
- **WHEN** Annika's Plus was granted at `2026-12-01T10:00:00Z` without an end, and the daily cleanup runs at `2027-12-01T03:00:00Z`
- **THEN** Annika still has Plus

#### Scenario: Paid Plus replaces a grant with an end
- **WHEN** Annika's grant ends at `2027-02-10T12:00:00Z`, a reading of her active subscription is saved at `2027-02-01T09:00:00Z`, and the daily cleanup runs at `2027-02-11T03:00:00Z`
- **THEN** Annika still has Plus, from the paid subscription

#### Scenario: The data export has the end of the grant
- **WHEN** Annika's grant ends at `2027-02-10T12:00:00Z` and she exports her data
- **THEN** the account's file says that she has Plus and that it ends on `2027-02-10`

### Requirement: Granting Plus with a command
An operator SHALL be able to grant Plus for a limited time in production with `pnpm plus:grant <email> [days]`. The days SHALL be a whole number from 1 to 365, 30 when not given, and the end SHALL be that many times 24 hours from the moment of the run.

- A user without Plus SHALL get a grant with that end.
- A user whose Plus was granted by hand, with an end or without, SHALL get the new end in its place.
- Plus from a paid subscription SHALL stay unchanged, and so SHALL a grant of a user who has a paid subscription that gives Plus.

The address SHALL be matched without regard to letter case. The command SHALL print the date Plus ends, in Finland's time, when it granted Plus. When it changed nothing, because no account has the address or its user pays for Plus, it SHALL say so and fail. Missing or malformed arguments SHALL be refused before anything is sent to the database, and a failed run SHALL print the reason and fail.

**No Playwright test:** it is an operator's command line script; Vitest covers its arguments and output, and a Workers test runs its statement against a migrated database.

#### Scenario: A grant for 30 days by default
- **WHEN** Annika is on the free tier, and the operator runs `pnpm plus:grant annika@example.com` at `2027-01-11T12:00:00Z`
- **THEN** Annika has Plus with the end `2027-02-10T12:00:00Z`, and the command prints `2027-02-10`

#### Scenario: A grant for a given number of days
- **WHEN** the operator runs `pnpm plus:grant Annika@Example.com 14` at `2027-01-11T12:00:00Z`
- **THEN** Annika, whose address is `annika@example.com`, has Plus with the end `2027-01-25T12:00:00Z`

#### Scenario: Granting again moves the end
- **WHEN** Annika's grant ends at `2027-02-10T12:00:00Z`, and the operator runs `pnpm plus:grant annika@example.com 30` at `2027-02-01T12:00:00Z`
- **THEN** her grant ends at `2027-03-03T12:00:00Z`

#### Scenario: A grant without an end gets one
- **WHEN** Annika's Plus was granted by hand without an end, and the operator runs `pnpm plus:grant annika@example.com` at `2027-01-11T12:00:00Z`
- **THEN** her grant ends at `2027-02-10T12:00:00Z`

#### Scenario: Paid Plus is not changed by the command
- **WHEN** Annika has Plus from a paid subscription, and the operator runs `pnpm plus:grant annika@example.com`
- **THEN** her Plus is still from the paid subscription without an end, and the command says that nothing was granted and fails

#### Scenario: A grant without an end stays for a user who pays
- **WHEN** Annika's Plus was granted by hand without an end, she also has a paid subscription that gives Plus, and the operator runs `pnpm plus:grant annika@example.com`
- **THEN** her grant still has no end, and the command says that nothing was granted and fails

#### Scenario: An address without an account
- **WHEN** no account has the address `liisa@example.com`, and the operator runs `pnpm plus:grant liisa@example.com`
- **THEN** no one gets Plus, and the command says that nothing was granted and fails

#### Scenario: Malformed arguments are refused
- **WHEN** the operator runs the command without an address, with `annika`, or with the days `0`, `366` or `1.5`
- **THEN** it prints how to use it and fails, and nothing is sent to the database
