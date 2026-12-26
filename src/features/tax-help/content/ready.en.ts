// The ready tax questions in English (openspec: tax-help, "Ready tax
// questions"): the same ids and the same quotes (ready.ts, Finnish) as every
// language. Not yet read by a fluent speaker.
import type { ReadyTexts } from './ready'

export const readyEn: ReadyTexts = {
  'deposit-damage': {
    question:
      "I didn't return the deposit because the tenant damaged the kitchen. Do I pay tax on it, and can I deduct the repair?",
    answer:
      "A deposit that isn't returned because of damage is tax-free compensation for the damage, so you pay no tax on it. You can deduct the cost of the repair from the rental income only to the extent that it exceeds the deposit and any other compensation received from the tenant. The value of your own work can't be deducted.",
  },
  'deposit-rent': {
    question: 'I used the deposit for unpaid rent. Is it income?',
    answer:
      "Yes. The deposit is taxable income to the amount you used to cover the unpaid rent. If you return the deposit to the tenant, it isn't your income.",
  },
  'financing-charge': {
    question:
      'The housing company places the financing charge in reserve. Can I deduct it from the rental income?',
    answer:
      "No. A charge placed in reserve isn't deductible, but is added to the acquisition cost of the share. Only a charge that the company has recorded as revenue is deductible. You get that information from the property manager.",
  },
  appliance: {
    question:
      'I bought a fridge or a washing machine for the rental flat. Can I deduct it at once?',
    answer:
      "You can if the acquisition cost is at most 1 200 euros: then it can be deducted at once as annual repairs. The acquisition cost of a dearer appliance is deducted as depreciation, which is at most 25 percent of the appliance's remaining value a year. The depreciation is made appliance by appliance.",
  },
  'repair-or-improvement': {
    question: 'Is a renovation annual repairs or an improvement?',
    answer:
      "In annual repairs the flat is brought back to its original condition, and the costs are deducted from the rental income in the year they are paid. In an improvement the flat becomes better than before, for example when glass is fitted on the balcony. The improvement of a flat in a housing company can't be deducted as an annual expense. You can ask for it to be deducted as straight-line depreciation in at most ten years.",
  },
  'before-first-tenant': {
    question:
      'I bought a flat and renovated it before the first tenant. Can I deduct the renovation as an annual expense?',
    answer:
      'No. The costs of a renovation made right after the purchase and before the letting are added to the acquisition cost of the flat, even if it is annual repairs. The costs of annual repairs can be deducted as annual expenses when the renovation is made after the tenant has actually moved in.',
  },
  'own-work': {
    question:
      "I painted the rental flat's walls myself. Can I deduct the value of my own work?",
    answer:
      'No. The share of your own work is not deductible in any case. Painting walls is annual repairs, and the costs of annual repairs are deducted from the rental income in the year they are paid.',
  },
  furnished: {
    question:
      "I'm letting a furnished two-room flat. How much is the furnishing deduction?",
    answer:
      "The flat-rate deduction is 60 euros a month when a furnished two-room or larger flat is let, and 40 euros a month for a furnished studio or a room. The number of tenants doesn't affect the deduction. You can also make the deduction as the amount of the actual costs.",
  },
  interest: {
    question:
      "Can I deduct the interest on an investment flat's loan from the rental income?",
    answer:
      "The interest isn't deducted directly from the rental income, but separately from all your capital income. So don't give the loan's interest on form 7H. You can give an income generation loan in MyTax. A condition for the deduction is that the letting has a steady purpose of earning income, which is the case when you charge the market rent.",
  },
  'empty-months': {
    question:
      'The flat was empty for two months between tenants. Can I deduct the maintenance charges of those months?',
    answer:
      "You can if the flat is in letting use all the time. The costs can be deductible also for the time when the flat is temporarily empty, for example when the tenant changes. You must be able to show the purpose of the letting, for example with letting ads. If the flat is empty for a long time, the letting isn't necessarily considered an income-earning activity any more.",
  },
  'co-owned': {
    question:
      'My spouse and I own the flat half each, but I paid the whole renovation. Which of us deducts it?',
    answer:
      "Both deduct half of the renovation's costs, even if only one paid them. The costs are deducted in proportion to the ownership shares, in the same way as the rental income is taxed.",
  },
  trips: {
    question:
      "I drove my own car to the housing company's general meeting. Can I deduct the trip?",
    answer:
      'You can. Trips to the general meeting during the letting are trips related to the letting. The basis of the deduction is the actual costs of the trips. Trips related to the letting also include viewing, inspection and maintenance visits.',
  },
}
