// What the demo accounts are filled with, through the app's own forms with
// the e2e helpers (English, the helpers' language).
import { expect, type Page } from '@playwright/test'
import { pdfFile, addDocument } from '../../../e2e/support/documents'
import { addFlat, card, flatId } from '../../../e2e/support/flats'
import {
  addFinancingCharge,
  openAmounts,
  setAmount,
  setTreatment,
} from '../../../e2e/support/amounts'
import { setIncreaseTerms } from '../../../e2e/support/rent-increases'
import {
  currentTenancyId,
  openRentMonth,
  recordPayment,
} from '../../../e2e/support/rent-payments'
import {
  invitationCard,
  invite,
  openSharing,
  pending,
} from '../../../e2e/support/sharing'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { addFee, addTenant, changeRent } from '../../../e2e/support/tenancies'
import { jpegPhoto, logEntry } from '../../../e2e/support/transactions'
import { addUsageCharge } from '../../../e2e/support/usage-charges'
import {
  aino,
  eero,
  koivukatu,
  LAST_YEAR,
  paidMonths,
  satamakatu,
  THIS_YEAR,
  typed,
} from './demo.ts'

interface SampleFile {
  name: string
  mimeType: string
  buffer: Buffer
}

/** Files of one's own in place of the placeholders the guide uses. */
export interface DemoFiles {
  lease?: SampleFile
  repairReceipt?: SampleFile
  advertReceipt?: SampleFile
}

/**
 * Annika and Oskari's two flats, their tenancies, money and lease. The guide's
 * accounts hold exactly this (demo.setup.ts); the open demo adds to it
 * (public-demo.setup.ts).
 */
export async function fillInDemoData(
  page: Page,
  oskari: Page,
  oskariEmail: string,
  files: DemoFiles = {},
): Promise<{ koivukatuId: string; satamakatuId: string }> {
  // Annika's first flat, owned since the start of last year.
  await addFlat(page, {
    ...koivukatu,
    ownedSince: typed(LAST_YEAR, 1, 1),
  })
  const id = await flatId(page, koivukatu.streetAddress)

  // Oskari is invited, accepts, and the shares become equal in July last year.
  await openSharing(page, id)
  await invite(page, oskariEmail)
  // Saved before Oskari opens the app, or his page has no invitation.
  await expect(pending(page)).toContainText(oskariEmail)
  await oskari.goto('/')
  await waitForHydration(oskari)
  await invitationCard(oskari).getByRole('button', { name: 'Accept' }).click()
  await expect(card(oskari, koivukatu.streetAddress)).toBeVisible()
  await openSharing(page, id)
  await page.getByRole('button', { name: 'Change ownership' }).click()
  await page.getByRole('button', { name: 'Equal shares' }).click()
  await page.getByRole('textbox', { name: 'From' }).fill(typed(LAST_YEAR, 7, 1))
  await page.getByRole('button', { name: 'Save ownership change' }).click()
  await expect(
    page.getByText('You 50% · Oskari Kotivalo 50%').first(),
  ).toBeVisible()

  // The tenancy since last April: rent 890 €, 910 € from January.
  await addTenant(page, id, {
    ...aino,
    contractMade: typed(LAST_YEAR, 3, 15),
    start: typed(LAST_YEAR, 4, 1),
    rent: '890',
    dueDay: '5',
    deposit: '1780',
    occupants: '1',
  })
  await changeRent(page, '910', typed(THIS_YEAR, 1, 1))
  // Index terms with a reference month old enough that the suggestion has both
  // options with the fixed index figures.
  await setIncreaseTerms(page, {
    reviewMonth: 'January',
    firstYear: String(THIS_YEAR + 1),
    method: 'Index',
    month: 'February',
    year: '2023',
    rent: '890',
  })
  await addFee(page, {
    kind: 'Parking space',
    amount: '25',
    from: typed(LAST_YEAR, 4, 1),
  })

  // The housing company's charges and the water charge.
  await openAmounts(page, id)
  await setAmount(page, 'Maintenance charge', '215', typed(LAST_YEAR, 1, 1))
  await addFinancingCharge(page, 'Putkiremontti', '86', typed(LAST_YEAR, 1, 1))
  await setTreatment(page, 'Placed in reserve', typed(LAST_YEAR, 1, 1))
  await addUsageCharge(page, id, {
    kind: 'Water charge',
    amount: '22',
    from: typed(LAST_YEAR, 4, 1),
  })

  // The rent has been paid on the 5th since April.
  const tenancy = await currentTenancyId(page, id)
  for (const { month, paidOn } of paidMonths()) {
    await openRentMonth(page, id, tenancy, month)
    await recordPayment(page, { paidOn })
  }

  // Entries and a document.
  await logEntry(page, id, {
    category: 'Insurance',
    amount: '96',
    date: typed(LAST_YEAR, 1, 15),
    note: 'Kotivakuutus',
  })
  await logEntry(page, id, {
    category: 'Annual repair',
    amount: '420',
    date: typed(LAST_YEAR, 5, 12),
    note: 'Keittiön hana ja hanan asennus',
    receipt: files.repairReceipt,
  })
  // This year's entry, with a receipt (1 January is never in the future).
  await logEntry(page, id, {
    category: 'Other expense',
    amount: '39',
    date: typed(THIS_YEAR, 1, 1),
    note: 'Vuokrailmoitus',
    receipt: files.advertReceipt ?? (await jpegPhoto(page, 600, 900)),
  })
  await addDocument(page, id, {
    file: files.lease ?? pdfFile('vuokrasopimus.pdf'),
    kind: 'Lease',
    name: 'Vuokrasopimus Aino Koski',
    date: typed(LAST_YEAR, 3, 15),
  })

  // The second flat: Annika's alone, with a tenancy that ended last year and
  // a deposit not yet returned.
  await addFlat(page, { ...satamakatu, ownedSince: typed(LAST_YEAR, 1, 1) })
  const second = await flatId(page, satamakatu.streetAddress)
  await addTenant(page, second, {
    ...eero,
    contractMade: typed(LAST_YEAR, 1, 20),
    start: typed(LAST_YEAR, 2, 1),
    rent: '640',
    deposit: '1280',
    ending: {
      by: 'Tenant',
      noticeDate: typed(LAST_YEAR, 11, 1),
      lastDay: typed(LAST_YEAR, 12, 31),
    },
  })
  return { koivukatuId: id, satamakatuId: second }
}
