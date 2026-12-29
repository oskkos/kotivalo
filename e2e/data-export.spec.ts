import { expect, test } from '@playwright/test'
import { signIn, uniqueEmail } from './support/sign-in'
import {
  accepted,
  coOwned,
  grantRecording,
  ownerWithFlat,
} from './support/sharing'
import { openAmounts, setAmount, setOneOffCharge } from './support/amounts'
import { addFlat, kuusikuja } from './support/flats'
import { addDocument, pdfFile } from './support/documents'
import { addTenant, aino, setOneOffRent } from './support/tenancies'
import { logEntry, pdfReceipt } from './support/transactions'
import {
  downloadExport,
  type Downloaded,
  openAccount,
  todayInFinland,
  useFinnish,
} from './support/data-export'

// The tests' language is English; the tests that read the Finnish files
// switch the account to Finnish after the data is in.

const insurance = {
  category: 'Insurance',
  amount: '186',
  date: '01/02/2026',
}

/** The texts of the ZIP's spreadsheets and text file. */
const textFiles = (zip: Downloaded) =>
  Object.keys(zip.files)
    .filter((path) => /\.(csv|txt)$/.test(path))
    .map((path) => zip.text(path))

const SHEETS = [
  'tili.csv',
  'ilmoituslaitteet.csv',
  'muutokset.csv',
  'asunnot.csv',
  'omistus.csv',
  'vuokrasuhteet.csv',
  'vuokralaiset.csv',
  'vuokrat.csv',
  'asukkaat.csv',
  'maksut-vuokran-lisaksi.csv',
  'vuokranmaksut.csv',
  'vakuuksien-palautukset.csv',
  'kirjaukset.csv',
  'vastikkeet.csv',
  'poikkeavat-kuukaudet.csv',
  'rahoitusvastikkeen-kasittely.csv',
  'kayttomaksut.csv',
  'dokumentit.csv',
  'lue-minut.txt',
]

test.describe("Downloading one's data", () => {
  test('Downloading the data of a flat with an entry', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await logEntry(page, flat, insurance)
    await useFinnish(page)

    const zip = await downloadExport(page)

    expect(zip.fileName).toBe(`kotivalo-${todayInFinland()}.zip`)
    for (const name of SHEETS) {
      expect(Object.keys(zip.files)).toContain(name)
    }
    expect(zip.text('kirjaukset.csv')).toContain(
      'Kuusikuja 3 B 12;2026-02-01;Meno;Vakuutus;;186,00',
    )
    // The byte order mark, so Excel shows ä and ö.
    expect([...(zip.files['tili.csv'] ?? []).slice(0, 3)]).toEqual([
      0xef, 0xbb, 0xbf,
    ])
    await expect(
      page.getByRole('button', { name: 'Lataa tiedot' }),
    ).toBeEnabled()
  })

  test('A member downloads a shared flat', async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser)
    await logEntry(page, id, insurance)

    const zip = await downloadExport(jussi)

    expect(zip.text('flats.csv')).toContain('Kuusikuja 3 B 12')
    expect(zip.text('flats.csv')).toContain('Member')
    expect(zip.text('entries.csv')).toContain('Kuusikuja 3 B 12,2026-02-01')
  })

  test('A user without flats', async ({ page }) => {
    const email = uniqueEmail('tyhja')
    await signIn(page, email, 'Tyhjä')

    const zip = await downloadExport(page)

    expect(zip.text('account.csv')).toContain(`Tyhjä,${email}`)
    expect(Object.keys(zip.files)).toContain('read-me.txt')
    expect(zip.text('flats.csv').split('\r\n').filter(Boolean)).toHaveLength(1)
    expect(zip.text('entries.csv').split('\r\n').filter(Boolean)).toHaveLength(
      1,
    )
  })
})

test.describe('What the data export contains', () => {
  test("A member's recording rights are in the export", async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser)
    await grantRecording(page, id)
    await useFinnish(jussi)

    const zip = await downloadExport(jussi)

    expect(zip.text('asunnot.csv')).toContain('Kuusikuja 3 B 12')
    expect(zip.text('asunnot.csv')).toContain('Jäsen, saa kirjata')
  })

  test('Co-owners appear by name only', async ({ page, browser }) => {
    await coOwned(page, browser)
    await useFinnish(page)

    const zip = await downloadExport(page)

    const ownership = zip.text('omistus.csv')
    expect(ownership).toContain('Annika;50;2025-03-01')
    expect(ownership).toContain('Jussi;50;2025-03-01')
    for (const text of textFiles(zip)) {
      expect(text).not.toMatch(/jussi[\w.-]*@/i)
    }
  })

  test('One-off months are included', async ({ page }) => {
    const lastYear = new Date().getFullYear() - 1
    const flat = await ownerWithFlat(page)
    await openAmounts(page, flat)
    await setAmount(
      page,
      'Maintenance charge',
      '214',
      `01/01/${String(lastYear)}`,
    )
    await setOneOffCharge(page, {
      charge: 'Maintenance charge',
      month: 'March',
      year: lastYear,
      amount: '0',
    })
    await addTenant(page, flat, aino)
    await setOneOffRent(page, {
      month: 'December',
      year: lastYear,
      amount: '600',
      note: 'Remontti',
    })
    await useFinnish(page)

    const zip = await downloadExport(page)

    const rows = zip.text('poikkeavat-kuukaudet.csv')
    expect(rows).toContain(
      `Kuusikuja 3 B 12;Vuokra: Aino Koski;${String(lastYear)}-12;600,00;Remontti`,
    )
    expect(rows).toContain(
      `Kuusikuja 3 B 12;Hoitovastike;${String(lastYear)}-03;0,00;`,
    )
  })

  test('All years of entries', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await logEntry(page, flat, { ...insurance, date: '31/12/2024' })
    await logEntry(page, flat, { ...insurance, date: '01/01/2026' })

    const zip = await downloadExport(page)

    const entries = zip.text('entries.csv')
    expect(entries).toContain('2024-12-31')
    expect(entries).toContain('2026-01-01')
  })

  test("Another user's flat is not included", async ({ page, browser }) => {
    await ownerWithFlat(page)
    const other = await browser.newPage()
    await signIn(other, uniqueEmail('pekka'), 'Pekka')
    await addFlat(other, {
      ...kuusikuja,
      streetAddress: 'Rantatie 15 C 21',
    })

    const zip = await downloadExport(page)

    for (const text of textFiles(zip)) {
      expect(text).not.toContain('Rantatie')
    }
    await other.close()
  })
})

test.describe('Receipts and documents in the data export', () => {
  test('A receipt is in the ZIP', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    const receipt = pdfReceipt()
    await logEntry(page, flat, {
      ...insurance,
      receipt: { ...receipt, name: 'vakuutus.pdf' },
    })
    await useFinnish(page)

    const zip = await downloadExport(page)

    const path = 'kuitit/Kuusikuja 3 B 12/2026-02-01 vakuutus.pdf'
    expect(Buffer.from(zip.files[path] ?? []).equals(receipt.buffer)).toBe(true)
    expect(zip.text('kirjaukset.csv')).toContain(path)
  })

  test('A document is in the ZIP', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    const file = pdfFile('tilinpaatos.pdf')
    await addDocument(page, flat, {
      file,
      kind: 'Housing company paper',
      category: 'Financial statement',
      name: 'Tilinpäätös 2025',
      date: '28/04/2026',
    })
    await useFinnish(page)

    const zip = await downloadExport(page)

    const path = 'dokumentit/Kuusikuja 3 B 12/2026-04-28 tilinpaatos.pdf'
    expect(Buffer.from(zip.files[path] ?? []).equals(file.buffer)).toBe(true)
    expect(zip.text('dokumentit.csv')).toContain(path)
  })

  test('Two receipts with the same name on the same day', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    for (const amount of ['10', '20']) {
      await logEntry(page, flat, {
        ...insurance,
        amount,
        receipt: { ...pdfReceipt(), name: 'kuitti.pdf' },
      })
    }
    await useFinnish(page)

    const zip = await downloadExport(page)

    const paths = Object.keys(zip.files)
    expect(paths).toContain('kuitit/Kuusikuja 3 B 12/2026-02-01 kuitti.pdf')
    expect(paths).toContain('kuitit/Kuusikuja 3 B 12/2026-02-01 kuitti (2).pdf')
  })

  test('A file the server no longer has', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await logEntry(page, flat, {
      ...insurance,
      receipt: { ...pdfReceipt(), name: 'vakuutus.pdf' },
    })
    await useFinnish(page)
    await page.route('**/api/receipts/**', (route) =>
      route.fulfill({ status: 404, body: '' }),
    )

    const zip = await downloadExport(page)

    const path = 'kuitit/Kuusikuja 3 B 12/2026-02-01 vakuutus.pdf'
    expect(Object.keys(zip.files)).not.toContain(path)
    expect(zip.text('lue-minut.txt')).toContain(`- ${path}`)
    await expect(
      page.getByText(
        `Ladattu: kotivalo-${todayInFinland()}.zip. Puuttuvia tiedostoja: 1, lue lisää tiedostosta lue-minut.txt.`,
      ),
    ).toBeVisible()
    expect(zip.fileName).toBe(`kotivalo-${todayInFinland()}.zip`)
  })
})

test.describe('A failed data export', () => {
  test('The connection is lost during the files', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await logEntry(page, flat, {
      ...insurance,
      receipt: { ...pdfReceipt(), name: 'vakuutus.pdf' },
    })
    await openAccount(page)
    await page.route('**/api/receipts/**', (route) =>
      route.abort('internetdisconnected'),
    )
    let downloaded = false
    page.on('download', () => {
      downloaded = true
    })

    await page.getByRole('button', { name: 'Download your data' }).click()

    const alert = page.getByRole('alert')
    await expect(alert).toContainText('Your data could not be downloaded.')
    await expect(alert).toContainText('Check your network connection')
    await expect(
      page.getByRole('button', { name: 'Download your data' }),
    ).toBeEnabled()
    expect(downloaded).toBe(false)
  })

  test('The server fails to give a file', async ({ page }) => {
    const flat = await ownerWithFlat(page)
    await logEntry(page, flat, {
      ...insurance,
      receipt: { ...pdfReceipt(), name: 'vakuutus.pdf' },
    })
    await openAccount(page)
    await page.route('**/api/receipts/**', (route) =>
      route.fulfill({ status: 500, body: '' }),
    )
    let downloaded = false
    page.on('download', () => {
      downloaded = true
    })

    await page.getByRole('button', { name: 'Download your data' }).click()

    const alert = page.getByRole('alert')
    await expect(alert).toContainText('Your data could not be downloaded.')
    await expect(alert).not.toContainText('Check your network connection')
    await expect(
      page.getByRole('button', { name: 'Download your data' }),
    ).toBeEnabled()
    expect(downloaded).toBe(false)
  })
})
