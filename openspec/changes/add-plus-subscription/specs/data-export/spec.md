## ADDED Requirements

### Requirement: The subscription in the data export
The account file ("What the data export contains") SHALL hold whether the user has Kotivalo Plus and since when, and for a user who has bought it the interval, the price, the date it started, and the date it renews or ends. It SHALL NOT hold the payment provider's customer or subscription id.

**No Playwright test:** the export's content is checked in Vitest, as in "What the data export contains".

#### Scenario: A paid subscription is in the account file
- **WHEN** Annika bought a year of Plus on `2027-01-10` and downloads her data
- **THEN** the account file has the yearly interval, `49,00`, the start `2027-01-10` and the renewal `2028-01-10`, and no file has an id of the payment provider

#### Scenario: A free user's account file
- **WHEN** Jussi, who has never had Plus, downloads his data
- **THEN** the account file says that he has no Plus, and the subscription's fields are empty
