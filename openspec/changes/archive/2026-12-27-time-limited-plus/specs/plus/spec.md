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
