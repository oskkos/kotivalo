## Context

`YearSummaryPage.tsx` shows the flats' cards, `EstimateCard` and a lavender note that names the flats not included and says that loan interest is not on form 7H. The view already has what the new card depends on: `view.holder.kind`, `view.year`, `view.today` and `view.flats`.

### What the sources say (read 2026-12-17)

| Reminder | Source |
| --- | --- |
| Membership fee | [Suomen Vuokranantajat](https://vuokranantajat.fi/yhdistys/tietoa-jasenyydesta/jasenmaksut/): a cost of earning the income, deductible from rental income. The Tax Administration's pages don't mention it. |
| Where to report it | [7H instructions](https://www.vero.fi/en/About-us/contact-us/forms/filling-instructions/7h-rental-income-rental-apartments--instructions/): each flat is itemised separately, and row 2.5 is for "other costs relating to rental income". No source names the row for a membership fee: this is an inference. |
| The loan's purpose | [Sijoitusasunnon lainan korko](https://www.vero.fi/henkiloasiakkaat/omaisuus/vuokratulot/vahennykset/sijoitusasunnon_lainan_koro/): check on the return that the purpose is *tulonhankkimislaina*. [Korko tuloverotuksessa](https://www.vero.fi/henkiloasiakkaat/vahennykset/mita-voi-vahentaa/velat-ja-korot/korko-tuloverotuksessa/): a wrong purpose is corrected in MyTax or on form 50B. |
| The loan's other costs | The same page: the arrangement and disbursement fees are not interest, and on income-generation debt they are deducted as costs of earning the income. |

## Goals / Non-Goals

**Goals:**
- The owner remembers three things that Kotivalo can't know, at the time they fill in the return.
- Every sentence has a source, or says no more than the sources do.

**Non-Goals:**
- Recording own costs or loans (#254 "Not included", #35).
- Remembering that a reminder was read, or hiding the card.
- The tax season email (#84).

## Decisions

### 1. A card of its own, not more lines in the lavender note

The lavender note explains the figures; this card asks the user to do something. It goes between `EstimateCard` and the note, as a section with an `h2` and a list (`TaxReturnReminders.tsx`), in the look of `EstimateCard`. Each item has a short bold name and one or two sentences.

### 2. Finished years only

The return and its pre-filled figures exist only after the year has ended. In the current year the card would be on the page for months with nothing to do. The condition is `view.holder.kind === 'own' && view.year < year of view.today`. From January to June the page opens on the previous year, so the card is there by default in the tax season.

*Alternative:* every year. Simpler by one comparison, but people stop reading a note that is always there.

### 3. The same card for everyone

Kotivalo doesn't know whether the user has a loan or a membership, so the items are worded to fit a reader who has neither (*jos sinulla on laina*). An entry's note could reveal a recorded membership fee, but guessing from free text would be wrong too often. The introduction covers it: "unless you have recorded them".

### 4. The loan's other costs: no row named

Neither of the Tax Administration's guidance pages says who deducts the costs of one owner's own loan on a co-owned flat (#35). The card therefore says that the costs are deducted separately, not on which row or by whom. An only owner can record them as *Muu meno* already.

The pages also differ on the place: the [rental income guidance](https://www.vero.fi/syventavat-vero-ohjeet/ohje-hakusivu/49336/vuokratulojen-verotus8/) (§3.3) deducts them from the rent, while the [English deductions page](https://www.vero.fi/en/individuals/property/rental_income/deductions/) says that bank fees are not entered under "Rental income".

### 5. Not in the PDF

The PDF is a record of the figures, which can be kept or given to an accountant. The reminders are for the person filling in the return, and the cover already says that the figures are checked on MyTax.

### 6. The copy

The Finnish draft, for the review; Swedish and English are written with the `translate` skill.

> **Muista veroilmoituksessa**
> Nämä eivät ole mukana luvuissa eivätkä veroarviossa, ellet ole kirjannut niitä asunnon menoiksi.
> - **Omat menosi:** esimerkiksi vuokranantajien yhdistyksen jäsenmaksu voi olla vähennyskelpoinen. Jos vähennät sen, ilmoita se yhden asunnon muissa kuluissa ja vain kerran.
> - **Lainan käyttötarkoitus:** jos sinulla on laina vuokra-asuntoa varten, tarkista, että se on esitäytetyllä veroilmoituksella tulonhankkimislaina. Muuten korko voi jäädä vähentämättä.
> - **Lainan muut kulut:** järjestelypalkkio ja toimitusmaksu eivät ole korkoa, joten ne vähennetään erikseen.

The Finnish word in brackets is part of the Swedish and English messages. "Finnish originals of tax terms" lists the labels of the form 7H page and the PDF, and this card is on neither.

## Risks / Trade-offs

- **Only the association itself says that the membership fee is deductible** → the card says that it *may be* (decided in the review, 2026-12-17).
- **The membership fee's row is an inference** → the claim is limited to "one flat's other costs", the only row of form 7H it could be in. If the Tax Administration says otherwise, one message per language changes.
- **The guidance changes** → the sources are listed above with their date.
- **One more card on a long page** → it is under the figures, and only in finished years.
