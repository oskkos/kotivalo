## Why

Three items of the *Vaatii huomiota* list (#338, built in #351) say something other than what is meant (#353):

- **Rent:** "Vuokra maksamatta" is also shown for a month that is partly paid.
- **Charges:** "Vastikkeet puuttuvat" can be read as unpaid charges, when it means that none have been added.
- **Treatment:** "Rahoitusvastikkeen käsittely puuttuu" doesn't say which months lack a treatment. It shows also when a treatment is in effect now, if the treatment was set to start later than the financing charge. The treatment form then refuses the earlier date with "Päivä ei voi olla ennen viimeisintä muutosta." The only way out is to undo every treatment period and set them again, and nothing tells the user that, so the item can stay on the list for up to two years.

## What Changes

- **Rent item:** its title says that rent is missing, "Vuokraa puuttuu", since it covers late and partly paid months alike.
- **Charges item:** its title says that no charges have been added, "Vastikkeita ei ole lisätty", also when several flats are grouped under it.
- **Treatment item:**
  - It names the months without a treatment, such as "Tammikuu–kesäkuu 2026", in place of the line about form 7H.
  - It opens the treatment form with the first of those months as the start date.
  - Months before the flat's first ownership month don't count: the form refuses them, so the item could never go.
- **Treatment form:** it accepts a start date before the first treatment period, so the months before it can be given a treatment without undoing anything:
  - With the first period's treatment, the first period starts from that date, so the history keeps one period.
  - With the other treatment, it becomes a period of its own that ends the day before the first period.
  - No later period is changed.
  - A date from the first period's start to before the latest period's start is still refused, now with a reason of its own, `treatment_date_between_changes`, because "Päivä ei voi olla ennen viimeisintä muutosta" is no longer true on this form.
- The Swedish and English texts follow, written with the `translate` skill.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `attention`:
  - "Unpaid rent needs attention": the item's title says that rent is missing.
  - "Missing flat details need attention": the treatment item names its months and opens the form at the first of them.
  - "Grouping what needs attention": its scenarios quote the new title of the charges item.
- `recurring-amounts`: "The financing charge treatment": a date before the first period is accepted, as above.

## Impact

- **Code:**
  - `src/features/attention/`: the months in the treatment item, its link with `from`, and the texts.
  - `src/server/db/periods.ts`: a change that starts a sequence earlier, used only by the treatment.
  - `src/features/recurring-amounts/`: the repository and `setFinancingTreatment`.
- **Messages:** `attention_rent_title` and `attention_charges_missing` change in fi, sv and en. `attention_for_7h` stays for the charges item. One new key, `reason_treatment_date_between_changes`; the months are formatted with `formatMonthRange()`.
- **Screens:** the flats list's *Vaatii huomiota* card, row and dialog, and the treatment form *Rahoitusvastikkeen käsittely* (Design canvas: Kasittely). The form's layout doesn't change; only the dates it accepts do.
- **Tables:** none added or altered, and no migration.
- **Privacy and terms:** no new personal data. The privacy notice, the record of processing and `TERMS_VERSION` don't change.
- **Guide:**
  - `asunnot.mdx` and its translations: the item texts, and the requirement hashes.
  - `vastikkeet.mdx` and its translations: that the treatment can be set to start before the first one.
- **Other pages:** the ledger, the year summary and the charge amounts page read the treatment periods. They need no change, and they show the filled months once the treatment is set.
