## ADDED Requirements

### Requirement: Choosing how an improvement is deducted
An improvement entry SHALL have a deduction choice: the ten-year deduction (*tasapoisto*), in which a tenth is deducted in row 2.5 in each of the ten tax years from the year paid ("Ten-year deduction of an improvement"), or the acquisition cost (*hankintameno*), in which it is added to the flat's acquisition cost and is on no form 7H row. The form SHALL show the choice only for the category Improvement, starting on the ten-year deduction for a new entry, with a hint that the ten-year deduction is made only at the owner's request, claimed every year from the year paid, that a tenth not claimed in some year goes to the acquisition cost, and that what is not deducted goes to the acquisition cost when the flat is sold or no longer let. Editing an entry SHALL be able to change the choice. An improvement without a choice SHALL be refused with the reason `transaction_improvement_deduction_invalid`; an entry of another category SHALL be stored without a choice, whatever is sent. The choice applies to every owner of the flat.

#### Scenario: A new improvement starts on the ten-year deduction
- **WHEN** Annika, owner of `Kuusikuja 3 B 12`, chooses Expense and the category Improvement in the new entry form
- **THEN** the form shows the deduction choice with the ten-year deduction chosen, and its hint

#### Scenario: Saving an improvement to the acquisition cost
- **WHEN** Annika saves an improvement of `8 400,00` on `12.3.2026` with the acquisition cost choice
- **THEN** the flat has an expense of 840000 cents in `improvement` with the deduction `acquisition_cost`

#### Scenario: Changing the choice
- **WHEN** Annika edits an improvement with the ten-year deduction and chooses the acquisition cost
- **THEN** the entry's deduction is `acquisition_cost`, and the rest of it is unchanged

#### Scenario: Another category stores no choice
- **WHEN** Annika changes an improvement with the ten-year deduction to the category Annual repairs and saves
- **THEN** the entry is in `annual_repair` without a deduction choice

#### Scenario: An improvement without a choice is refused
- **WHEN** an owner sends an improvement without a deduction choice to the server
- **THEN** it is refused with the reason `transaction_improvement_deduction_invalid`, and nothing is stored

## MODIFIED Requirements

### Requirement: Entry categories
Each entry SHALL have one category from its type's list (design.md, "Categories"). Each category SHALL tell the form 7H row the entry goes to and whether it is taxable income or a deductible expense, and the form SHALL show this with a short hint for the chosen category. An improvement (perusparannus) SHALL be an expense category whose amount fills no row in the year paid as such, because it is not deducted all at once: it is deducted in tenths over ten tax years from the year paid, or added to the flat's acquisition cost, as its deduction choice says ("Choosing how an improvement is deducted"). The form and the details SHALL say that it is not deducted all at once. Rent and the monthly maintenance and financing charges SHALL NOT be categories, because they are computed from their periods. A category of the other type SHALL be refused with the reason `transaction_category_invalid`.

#### Scenario: The chosen category shows its tax hint
- **WHEN** an owner chooses Expense and the category Annual repairs in the new entry form
- **THEN** the form shows that it is a deductible expense, with the hint for annual repairs

#### Scenario: An improvement is not deducted all at once
- **WHEN** an owner chooses Expense and the category Improvement in the new entry form
- **THEN** the form shows that it is not deducted all at once, and offers the deduction choice

#### Scenario: Rent is not a category
- **WHEN** an owner chooses Income in the new entry form
- **THEN** no category is rent, and the hint for other income says that rent is computed from the rent amount

#### Scenario: A category of the other type is refused
- **WHEN** an owner sends an income with the category `annual_repair` to the server
- **THEN** it is refused with the reason `transaction_category_invalid`, and nothing is stored

### Requirement: Entry details
Selecting an entry on the Entries page SHALL open its details: the signed amount, the note, the category, whether it is taxable income or a deductible expense, the flat, the date, the year and the form 7H row it goes to (for an improvement, its deduction choice: the ten tax years and row 2.5, or that it is added to the acquisition cost), who logged it and when ("You" for oneself), and its receipt or that it has none. Owners SHALL see an Edit button; members SHALL NOT.

#### Scenario: The details of an expense
- **WHEN** Annika opens the expense of 14550 cents in `annual_repair` on `2026-11-12` that she logged
- **THEN** the details show `−145,50 €`, Annual repairs, deductible, `12.11.2026`, the year summary row of 2026 for annual repairs, and that she logged it

#### Scenario: An entry logged by a co-owner
- **WHEN** Jussi logged an entry for `Kuusikuja 3 B 12` and Annika, its other owner, opens it
- **THEN** the details show that Jussi logged it

#### Scenario: The details of an improvement deducted in tenths
- **WHEN** Annika opens an improvement of 1200000 cents on `2026-04-02` with the ten-year deduction
- **THEN** the details show `−12 000,00 €`, Improvement, that it is deducted in tenths in the tax years 2026–2035 in row 2.5, and no row of 2026 for the whole amount

#### Scenario: The details of an improvement added to the acquisition cost
- **WHEN** Annika opens an improvement with the acquisition cost choice
- **THEN** the details show that it is added to the flat's acquisition cost and is not on form 7H
