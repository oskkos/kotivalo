## ADDED Requirements

### Requirement: What to remember on the tax return
For the own share of a finished year (a year before the current one) with at least one flat in the summary, the year summary page SHALL show a card *Muista veroilmoituksessa* after the rental income after costs ("Rental income after costs"). The card SHALL say that what it lists is not in the figures or the tax estimate, unless the user has recorded it as a flat's expense. It SHALL list:
- **the user's own costs**, with a landlord association's membership fee as the example: it may be deductible, and if the user deducts it, it is reported in one flat's other costs (row 2.5), and only once
- **the purpose of the loan**: to check that the loan of a let flat is marked as an income-generation loan (*tulonhankkimislaina*) on the pre-filled tax return, because otherwise its interest may be left undeducted
- **the loan's other costs**, with the arrangement fee (*järjestelypalkkio*) and the bank's service fee (*toimitusmaksu*) as examples: they are not interest and are deducted separately

In Swedish and English, the loan's purpose SHALL be followed by the Finnish word in brackets. The card SHALL be the same whatever the user has recorded, and SHALL change no figure. It SHALL NOT be shown for another owner, the whole flats, the current year or a year without flats in the summary, nor in the PDF.

#### Scenario: The reminders of a finished year
- **WHEN** Annika owns 5000 basis points of `Kuusikuja 3 B 12` since `2024-05-01`, today is `2026-12-17`, and she opens her year summary of 2025
- **THEN** the page shows the card *Muista veroilmoituksessa* with her own costs, the loan's purpose and the loan's other costs, and says that they are not in the figures or the tax estimate unless recorded

#### Scenario: No reminders in the current year
- **WHEN** today is `2026-12-17`, and Annika opens her year summary of 2026
- **THEN** the page shows the rental income after costs and no card *Muista veroilmoituksessa*

#### Scenario: The year is finished on 1 January
- **WHEN** today is `2027-01-01`, and Annika opens her year summary of 2026
- **THEN** the page shows the card *Muista veroilmoituksessa*

#### Scenario: No reminders for others' figures
- **WHEN** Annika opens the year summary of 2025 with Mikko Virtanen chosen, and then with the whole flats
- **THEN** neither shows the card *Muista veroilmoituksessa*

#### Scenario: No reminders without flats in the summary
- **WHEN** Annika had no ownership share in any flat in 2023, and opens 2023
- **THEN** the page shows no card *Muista veroilmoituksessa*

#### Scenario: The loan's purpose in English
- **WHEN** Annika's language is English, and she opens her year summary of 2025
- **THEN** the card names the loan's purpose in English, followed by "(tulonhankkimislaina)"
