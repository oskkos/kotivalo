## MODIFIED Requirements

### Requirement: When the AI provider fails
A call to the provider SHALL time out after 20 seconds, or after 45 seconds for a housing company paper ("Reading a charge invoice"), whose 12 pages can take longer, and SHALL NOT be retried. The failure SHALL be classed:
- `rate_limited`: the provider answers 429
- `unavailable`: it answers 5xx, times out or can't be reached
- `rejected`: it answers 400 or 422, e.g. for a file it can't read
- `unauthorized`: it answers 401 or 403
- `quota`: it answers 402, the account's credits or spending limit being used up

Every failure SHALL be refused with the reason `reading_unavailable`. The feature SHALL then work as it does without a reading.

**No Playwright test:** the provider's answers are faked in Workers tests; what the user sees is in "When a receipt can't be read".

#### Scenario: A slow provider times out
- **WHEN** the provider has not answered a receipt's reading in 20 seconds
- **THEN** the reading is refused with the reason `reading_unavailable`, and `ai.call_failed` is logged at `warn` with the failure `unavailable`

#### Scenario: A key the provider refuses is an error
- **WHEN** the provider answers a reading with 401
- **THEN** the reading is refused with the reason `reading_unavailable`, and `ai.call_failed` is logged at `error` with the failure `unauthorized`

#### Scenario: Used-up credits are an error
- **WHEN** the provider answers a reading with 402
- **THEN** the reading is refused with the reason `reading_unavailable`, and `ai.call_failed` is logged at `error` with the failure `quota`

#### Scenario: A file the provider can't read is a warning
- **WHEN** the provider answers a reading with 422
- **THEN** the reading is refused with the reason `reading_unavailable`, and `ai.call_failed` is logged at `warn` with the failure `rejected`

#### Scenario: A housing company paper waits longer
- **WHEN** the provider answers the reading of a housing company paper after 30 seconds
- **THEN** the reading is returned and `ai.call_succeeded` is logged

#### Scenario: A housing company paper times out after 45 seconds
- **WHEN** the provider has not answered the reading of a housing company paper in 45 seconds
- **THEN** the reading is refused with the reason `reading_unavailable`, and `ai.call_failed` is logged at `warn` with the failure `unavailable`
