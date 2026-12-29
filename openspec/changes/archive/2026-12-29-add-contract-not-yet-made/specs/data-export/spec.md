## ADDED Requirements

### Requirement: A contract not made in the data export
The tenancies file of the data export (`vuokrasuhteet.csv` in Finnish) ("What the data export contains") SHALL leave the *Sopimus tehty* column empty for a tenancy whose contract isn't made ("Marking a tenancy's contract made"), and SHALL give the date for every other tenancy. Every tenancy made in Kotivalo has the date once its contract is made, so an empty cell means that it isn't made yet.

**No Playwright test:** the export's content is checked in Vitest, as in "What the data export contains".

#### Scenario: A contract not made has no date in the export
- **WHEN** `Annika`'s flat `Koivupolku 7 A 4` has `Sara Niemi`'s tenancy with its contract not made, and `Kuusikuja 3 B 12` has `Aino Koski`'s with the contract made `2025-02-12`, and she downloads her data
- **THEN** `vuokrasuhteet.csv`'s row of `Sara Niemi` has an empty *Sopimus tehty*, and `Aino Koski`'s has `2025-02-12`
