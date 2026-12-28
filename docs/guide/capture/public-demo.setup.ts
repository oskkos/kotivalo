// The open demo's data (openspec: public-demo): the guide's demo data with
// Plus for Annika only, two more flats and sample papers, filled in through the
// app's own forms and then checked. One pair serves every language.
// `GUIDE_DEMO_TAG` gives a local run accounts of its own; the demo's workflow
// runs it on an empty database without one.
import { execFileSync } from 'node:child_process'
import { expect, test, type Page } from '@playwright/test'
import {
  demoDataProblems,
  demoQueries,
  type DemoRows,
} from '../../../scripts/demo/data.ts'
import {
  addFinancingCharge,
  openAmounts,
  setAmount,
  setTreatment,
} from '../../../e2e/support/amounts'
import {
  esimerkkikatu,
  expectCardRead,
} from '../../../e2e/support/charge-invoices'
import { endedTenancyId } from '../../../e2e/support/deposits'
import { fillDocument, openAddDocument } from '../../../e2e/support/documents'
import { addFlat, flatId, kuusikuja } from '../../../e2e/support/flats'
import {
  currentTenancyId,
  openRentMonth,
  recordPayment,
} from '../../../e2e/support/rent-payments'
import { setPlus } from '../../../e2e/support/plus'
import { signIn } from '../../../e2e/support/sign-in'
import { addTenant } from '../../../e2e/support/tenancies'
import { logEntry } from '../../../e2e/support/transactions'
import { addUsageCharge } from '../../../e2e/support/usage-charges'
import { LAST_YEAR, THIS_MONTH, THIS_YEAR, typed } from './demo.ts'
import { fillInDemoData } from './demo-data.ts'
import { chargeInvoice, lease, receipt, samplePdf } from './sample-papers.ts'
import { ROOT_DIR } from './paths.ts'
import { ENGLISH } from '../../../e2e/support/language'

const TAG = process.env.GUIDE_DEMO_TAG ?? ''
// The addresses the demo's sign-in looks for (platform/demo.server.ts).
const emails = {
  annika: `annika.demo${TAG}@example.com`,
  oskari: `oskari.demo${TAG}@example.com`,
}

/**
 * The rent of each month from `from` to `to` (`[year, month]`), or to this
 * month, on the 5th; this month's on the 1st, which is never in the future.
 */
async function payRent(
  page: Page,
  flat: string,
  tenancy: string,
  from: [number, number],
  to?: [number, number],
) {
  let [year, month] = from
  const until = to
    ? `${String(to[0])}-${String(to[1]).padStart(2, '0')}`
    : undefined
  for (;;) {
    const key = `${String(year)}-${String(month).padStart(2, '0')}`
    if (key > (until ?? THIS_MONTH)) {
      break
    }
    await openRentMonth(page, flat, tenancy, key)
    await recordPayment(page, {
      paidOn: typed(year, month, key === THIS_MONTH ? 1 : 5),
    })
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
}

/** Checks the filled database against what the spec says it holds. */
function checkData(): void {
  const queries = demoQueries(emails)
  const results = JSON.parse(
    execFileSync(
      'pnpm',
      [
        ...['exec', 'wrangler', 'd1', 'execute', 'DB', '--local'],
        ...['-c', 'wrangler.jsonc', '--json'],
        ...['--command', Object.values(queries).join('; ')],
      ],
      { cwd: ROOT_DIR, encoding: 'utf8' },
    ),
  ) as { results: unknown[] }[]
  const rows = Object.fromEntries(
    Object.keys(queries).map((name, i) => [name, results[i]?.results ?? []]),
  ) as unknown as DemoRows
  expect(demoDataProblems(rows, emails, THIS_MONTH)).toEqual([])
}

test("The open demo's data", async ({ page, browser }) => {
  test.setTimeout(600_000)
  await signIn(page, emails.annika, 'Annika Kotivalo')
  const oskari = await browser.newPage(ENGLISH)
  await signIn(oskari, emails.oskari, 'Oskari Kotivalo')
  await setPlus(page.request, emails.annika)

  const { satamakatuId } = await fillInDemoData(page, oskari, emails.oskari, {
    lease: await samplePdf(
      browser,
      'vuokrasopimus.pdf',
      lease(`15.3.${String(LAST_YEAR)}`, `1.4.${String(LAST_YEAR)}`),
    ),
    repairReceipt: await samplePdf(
      browser,
      'kuitti-hana.pdf',
      receipt(
        'LVI Esimerkki Oy',
        `12.5.${String(LAST_YEAR)}`,
        'Keittiön hana ja asennus',
        '420,00 €',
      ),
    ),
    advertReceipt: await samplePdf(
      browser,
      'kuitti-ilmoitus.pdf',
      receipt(
        'Ilmoituspalvelu Esimerkki',
        `1.1.${String(THIS_YEAR)}`,
        'Vuokrailmoitus',
        '39,00 €',
      ),
    ),
  })
  // Satamakatu's tenancy ran from February to December last year.
  const ended = await endedTenancyId(page, satamakatuId)
  await payRent(page, satamakatuId, ended, [LAST_YEAR, 2], [LAST_YEAR, 12])

  // Annika's third flat, whose charges the sample invoice changes.
  await addFlat(page, {
    ...esimerkkikatu,
    ownedSince: typed(LAST_YEAR, 1, 1),
  })
  const third = await flatId(page, esimerkkikatu.streetAddress)
  await openAmounts(page, third)
  await setAmount(page, 'Maintenance charge', '214', typed(LAST_YEAR, 1, 1))
  await addFinancingCharge(page, 'Putkiremontti', '86', typed(LAST_YEAR, 1, 1))
  await setTreatment(page, 'Placed in reserve', typed(LAST_YEAR, 1, 1))
  await addUsageCharge(page, third, {
    kind: 'Water charge',
    basis: 'Per occupant',
    amount: '20',
    from: typed(LAST_YEAR, 1, 1),
  })
  await addTenant(page, third, {
    name: 'Leena Lahtinen',
    email: 'leena.lahtinen@example.com',
    start: typed(LAST_YEAR, 1, 1),
    rent: '980',
    deposit: '1960',
    occupants: '2',
  })
  await payRent(page, third, await currentTenancyId(page, third), [
    LAST_YEAR,
    1,
  ])
  // Read by the local capture AI, and the reading stored with the paper.
  const invoice = await samplePdf(
    browser,
    'vastikelasku_2027.pdf',
    chargeInvoice(),
  )
  await openAddDocument(page, third)
  await fillDocument(page, {
    file: invoice,
    kind: 'Housing company paper',
    category: 'Charge notice or invoice',
    name: 'Vastikelasku 2027',
  })
  await page.getByRole('button', { name: 'Save document', exact: true }).click()
  await expectCardRead(page)

  // Oskari's own flat.
  await addFlat(oskari, { ...kuusikuja, ownedSince: typed(LAST_YEAR, 1, 1) })
  const own = await flatId(oskari, kuusikuja.streetAddress)
  await openAmounts(oskari, own)
  await setAmount(oskari, 'Maintenance charge', '168', typed(LAST_YEAR, 1, 1))
  await addTenant(oskari, own, {
    name: 'Mikko Salo',
    start: typed(LAST_YEAR, 3, 1),
    rent: '720',
    deposit: '1440',
    occupants: '1',
  })
  await payRent(oskari, own, await currentTenancyId(oskari, own), [
    LAST_YEAR,
    3,
  ])
  await logEntry(oskari, own, {
    category: 'Insurance',
    amount: '88',
    date: typed(LAST_YEAR, 3, 2),
    note: 'Kotivakuutus',
  })
  await logEntry(oskari, own, {
    category: 'Annual repair',
    amount: '145',
    date: typed(THIS_YEAR, 1, 1),
    note: 'Lukon huolto',
  })
  await oskari.close()

  checkData()
})
