## ADDED Requirements

### Requirement: Rent increase terms in the data export
The tenancies file of the data export (`vuokrasuhteet.csv` in Finnish) ("What the data export contains") SHALL have each tenancy's rent increase terms ("A tenancy's rent increase terms") in columns of their own: the review month, the first year, the method in the user's language, the percentage, the reference month, the point figure and the reference rent, each empty when the tenancy has no terms or its method has no such value. The rents file (`vuokrat.csv`) SHALL have the index month and the point figure that a rent's increase used ("The index figure an increase used"), empty for a rent that stores none.

**No Playwright test:** the export's content is checked in Vitest, as in "What the data export contains".

#### Scenario: Index terms in the export
- **WHEN** `Annika`'s `Kuusikuja 3 B 12` has `Aino Koski`'s tenancy with the terms review month 1, first year 2028 and the index with the reference month `2023-12`, the figure 2316 and the reference rent 90000 cents, and she downloads her data
- **THEN** `vuokrasuhteet.csv`'s row of `Aino Koski` has `1`, `2028`, *Indeksi*, an empty percentage, `2023-12`, `2316` and `900,00`

#### Scenario: A tenancy without terms in the export
- **WHEN** `Pekka Virtanen`'s tenancy has no rent increase terms, and `Annika` downloads her data
- **THEN** his row's increase columns are empty

#### Scenario: A rent's index figure in the export
- **WHEN** `Aino Koski`'s rent from `2027-01-01` stores the index month `2026-11-01` and the figure 2409, and `Annika` downloads her data
- **THEN** `vuokrat.csv`'s row of that rent has `2026-11` and `2409`, and the rows of her earlier rents have them empty
