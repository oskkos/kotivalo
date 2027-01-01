## ADDED Requirements

### Requirement: What is new in the data export
The account file of the data export ("What the data export contains") SHALL have the id of the newest entry of what is new that the user has seen, and SHALL leave it empty for a user who has seen none.

**No Playwright test:** the export's content is checked in Vitest, as in "What the data export contains".

#### Scenario: The seen entry in the export
- **WHEN** Annika has seen the entry `rent-increase` as the newest and downloads her data
- **THEN** the account file has `rent-increase` as the newest entry of what is new she has seen
