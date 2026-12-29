import { expect, test, type Page } from '@playwright/test'
import {
  attentionCard,
  attentionDialog,
  attentionRow,
  completeFlat,
  openAttention,
} from './support/attention'
import { todayInFinland } from './support/data-export'
import { addEndedTenancy } from './support/deposits'
import {
  addFlat,
  card,
  flatId,
  housingCompany,
  kuusikuja,
} from './support/flats'
import { setPlus } from './support/plus'
import {
  addFinancingCharge,
  openAmounts,
  setAmount,
  setTreatment,
} from './support/amounts'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import { monthAgo } from './support/statistics'
import { addTenant, aino } from './support/tenancies'

// The tests' language is English, so the app is in English. The mobile
// project is 390 × 844 px; the card's scenarios set a laptop's window.

/** `dd/mm/yyyy` of the day `days` from today in Finland. */
function typedIn(days: number): string {
  const date = new Date(`${todayInFinland()}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return [date.getUTCDate(), date.getUTCMonth() + 1]
    .map((n) => String(n).padStart(2, '0'))
    .concat(String(date.getUTCFullYear()))
    .join('/')
}

/** A tenant who started three months ago and has paid nothing. */
async function addUnpaidTenant(page: Page, id: string) {
  const start = monthAgo(3).typed(1)
  await addTenant(page, id, { ...aino, start, contractMade: start })
}

/** Signs in a new owner with Plus, who may have several flats. */
async function plusOwner(page: Page, name: string) {
  const email = uniqueEmail(name)
  await signIn(page, email)
  await setPlus(page.request, email)
}

test.describe('What needs attention', () => {
  test('A free user sees what needs attention', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    const id = await completeFlat(page, 'Kuusikuja 3 B 12')
    await addUnpaidTenant(page, id)
    await page.goto('/')
    await waitForHydration(page)

    await openAttention(page)
    await expect(
      attentionDialog(page).getByRole('link', { name: /Kuusikuja 3 B 12/ }),
    ).toContainText('Rent outstanding')
  })

  test('A vacant flat is not an item', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    await completeFlat(page, 'Rantatie 15 C 21')

    await expect(card(page, 'Rantatie 15 C 21')).toBeVisible()
    await expect(attentionRow(page)).toHaveCount(0)
  })
})

test.describe('A deposit not returned needs attention', () => {
  test('A deposit after the tenancy ended', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    const id = await completeFlat(page, 'Koivupolku 7 A 4')
    await addEndedTenancy(page, id)
    await page.goto('/')
    await waitForHydration(page)

    await openAttention(page)
    const item = attentionDialog(page).getByRole('link', {
      name: /Deposit not returned/,
    })
    await expect(item).toContainText('Koivupolku 7 A 4')
    await expect(item).toContainText('Aino Koski')
    await item.click()
    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/tenancy/[^/]+/deposit$`),
    )
  })
})

test.describe('Unpaid rent needs attention', () => {
  test('Several months are one item', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    const id = await completeFlat(page, 'Kuusikuja 3 B 12')
    await addUnpaidTenant(page, id)
    await page.goto('/')
    await waitForHydration(page)

    await expect(attentionRow(page)).toHaveText(/^1\s+thing needs attention$/)
    await openAttention(page)
    const item = attentionDialog(page).getByRole('link', {
      name: /Rent outstanding/,
    })
    await expect(item).toContainText('Aino Koski')
    await expect(item).toContainText('outstanding')
    await item.click()
    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/rent\\?year=${String(monthAgo(3).year)}$`),
    )
  })
})

test.describe('A tenancy ending needs attention', () => {
  test('Fourteen days before the last rent day', async ({ page }) => {
    await plusOwner(page, 'huomio')
    const soon = await completeFlat(page, 'Kuusikuja 3 B 12')
    const later = await completeFlat(page, 'Koivupolku 7 A 4')
    for (const [id, last] of [
      [soon, typedIn(14)],
      [later, typedIn(15)],
    ] as const) {
      const start = typedIn(-7)
      await addTenant(page, id, {
        ...aino,
        start,
        contractMade: start,
        termEnd: last,
        dueDay: '28',
      })
    }
    await page.goto('/')
    await waitForHydration(page)

    await openAttention(page)
    const endings = attentionDialog(page).getByRole('link', {
      name: /Tenancy ending/,
    })
    await expect(endings).toHaveCount(1)
    await expect(endings).toContainText('Kuusikuja 3 B 12')
    await endings.click()
    await expect(page).toHaveURL(new RegExp(`/properties/${soon}/tenancy$`))
  })
})

test.describe('A contract not made needs attention', () => {
  test('The day after the start', async ({ page }) => {
    await plusOwner(page, 'huomio')
    const started = await completeFlat(page, 'Koivupolku 7 A 4')
    const starting = await completeFlat(page, 'Kuusikuja 3 B 12')
    for (const [id, start] of [
      [started, typedIn(-1)],
      [starting, typedIn(0)],
    ] as const) {
      await addTenant(page, id, {
        name: 'Sara Niemi',
        start,
        contractNotMade: true,
        dueDay: '28',
      })
    }
    await page.goto('/')
    await waitForHydration(page)

    await openAttention(page)
    const contracts = attentionDialog(page).getByRole('link', {
      name: /Contract not made/,
    })
    await expect(contracts).toHaveCount(1)
    await expect(contracts).toContainText('Koivupolku 7 A 4')
    await expect(contracts).toContainText(
      `Sara Niemi · tenancy started ${typedIn(-1)}`,
    )
    await contracts.click()
    await expect(page).toHaveURL(new RegExp(`/properties/${started}/tenancy$`))
  })
})

test.describe('Missing flat details need attention', () => {
  test('A new flat without charges', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    await addFlat(page, { ...kuusikuja, ...housingCompany })
    const id = await flatId(page, kuusikuja.streetAddress)

    await openAttention(page)
    const item = attentionDialog(page).getByRole('link', {
      name: /No charges added/,
    })
    await expect(item).toContainText('Kuusikuja 3 B 12')
    await item.click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/amounts$`))
  })

  test('Charges added', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    await addFlat(page, { ...kuusikuja, ...housingCompany })
    const id = await flatId(page, kuusikuja.streetAddress)
    await openAmounts(page, id)
    await setAmount(page, 'Maintenance charge', '250', '01/01/2020')
    await page.goto('/')
    await waitForHydration(page)

    await expect(attentionRow(page)).toHaveCount(0)
  })

  test('A treatment set later than the financing charge', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    await addFlat(page, { ...kuusikuja, ...housingCompany })
    const id = await flatId(page, kuusikuja.streetAddress)
    const year = String(Number(todayInFinland().slice(0, 4)) - 1)
    await openAmounts(page, id)
    await setAmount(page, 'Maintenance charge', '250', '01/01/2020')
    await addFinancingCharge(page, 'Putkiremontti', '80', `01/01/${year}`)
    await setTreatment(page, 'Placed in reserve', `01/07/${year}`)
    await page.goto('/')
    await waitForHydration(page)

    await openAttention(page)
    const item = attentionDialog(page).getByRole('link', {
      name: /Financing charge treatment missing/,
    })
    await expect(item).toContainText(`January–June ${year}`)
    await item.click()
    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/amounts/treatment\\?from=${year}-01-01`),
    )
    await waitForHydration(page)
    await expect(page.getByRole('textbox', { name: 'Valid from' })).toHaveValue(
      `01/01/${year}`,
    )
    await page.getByRole('button', { name: 'Placed in reserve' }).click()
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(
      page.getByRole('heading', { name: 'Charges', exact: true }),
    ).toBeVisible()

    await page.goto('/')
    await waitForHydration(page)
    await expect(attentionRow(page)).toHaveCount(0)
  })

  test('The Business ID is missing', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    await addFlat(page, {
      ...kuusikuja,
      housingCompanyName: housingCompany.housingCompanyName,
      apartmentNumber: housingCompany.apartmentNumber,
    })
    const id = await flatId(page, kuusikuja.streetAddress)

    await openAttention(page)
    const item = attentionDialog(page).getByRole('link', {
      name: /Housing company details missing/,
    })
    await expect(item).toContainText('Missing: Business ID')
    await item.click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/edit$`))
  })
})

test.describe('Grouping what needs attention', () => {
  /** Three flats with neither charges nor housing company details: six items. */
  async function threeBareFlats(page: Page) {
    await plusOwner(page, 'huomio')
    for (const streetAddress of [
      'Kuusikuja 3 B 12',
      'Koivupolku 7 A 4',
      'Rantatie 15 C 21',
    ]) {
      await addFlat(page, { ...kuusikuja, streetAddress })
    }
  }

  test('More items are grouped by kind', async ({ page }) => {
    await threeBareFlats(page)

    await expect(attentionRow(page)).toHaveText(/^6\s+things need attention$/)
    await openAttention(page)
    const dialog = attentionDialog(page)
    await expect(
      dialog.getByRole('button', { name: 'No charges added · 3 flats' }),
    ).toBeVisible()
    await expect(
      dialog.getByRole('button', {
        name: 'Housing company details missing · 3 flats',
      }),
    ).toBeVisible()
    await expect(dialog.getByRole('link')).toHaveCount(0)
  })

  test('A group opens in place', async ({ page }) => {
    await threeBareFlats(page)
    await openAttention(page)
    const dialog = attentionDialog(page)
    const group = dialog.getByRole('button', {
      name: 'No charges added · 3 flats',
    })
    await group.click()

    await expect(group).toHaveAttribute('aria-expanded', 'true')
    await expect(dialog.getByRole('link')).toHaveText([
      /Koivupolku 7 A 4/,
      /Kuusikuja 3 B 12/,
      /Rantatie 15 C 21/,
    ])
    await dialog.getByRole('link', { name: /Koivupolku 7 A 4/ }).click()
    await expect(page).toHaveURL(/\/properties\/[^/]+\/amounts$/)
  })
})

test.describe('The attention card on wide screens', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('The card beside the flats', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    const id = await completeFlat(page, 'Kuusikuja 3 B 12')
    await addUnpaidTenant(page, id)
    await page.goto('/')
    await waitForHydration(page)

    const attention = attentionCard(page)
    await expect(attention).toBeVisible()
    await expect(attention).toContainText('Kuusikuja 3 B 12')
    await expect(attentionRow(page)).toHaveCount(0)
    const flat = await card(page, 'Kuusikuja 3 B 12').boundingBox()
    const summary = await page
      .getByRole('region', { name: / rent$/ })
      .boundingBox()
    const box = await attention.boundingBox()
    expect(flat && summary && box).toBeTruthy()
    if (flat && summary && box) {
      expect(box.x).toBeGreaterThanOrEqual(flat.x + flat.width)
      expect(box.x).toBe(summary.x)
      expect(box.y).toBeGreaterThanOrEqual(summary.y + summary.height)
    }
  })

  test('No card when nothing needs attention', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    await completeFlat(page, 'Kuusikuja 3 B 12')

    await expect(card(page, 'Kuusikuja 3 B 12')).toBeVisible()
    await expect(attentionCard(page)).toHaveCount(0)
  })
})

test.describe('The attention row on narrow screens', () => {
  /** Unpaid rent, no charges and no housing company details: three items. */
  async function flatWithThreeItems(page: Page) {
    await addFlat(page, kuusikuja)
    const id = await flatId(page, kuusikuja.streetAddress)
    await addUnpaidTenant(page, id)
    await page.goto('/')
    await waitForHydration(page)
    return id
  }

  test('The row on a phone', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    await flatWithThreeItems(page)

    await expect(attentionRow(page)).toHaveText(/^3\s+things need attention$/)
    await expect(attentionCard(page)).toHaveCount(0)
    const row = await attentionRow(page).boundingBox()
    const flat = await card(page, 'Kuusikuja 3 B 12').boundingBox()
    expect(row && flat).toBeTruthy()
    if (row && flat) {
      expect(row.y).toBeLessThan(flat.y)
    }
  })

  test('The row opens the list', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    const id = await flatWithThreeItems(page)

    await openAttention(page)
    await expect(attentionDialog(page).getByRole('link')).toHaveCount(3)
    await attentionDialog(page)
      .getByRole('link', { name: /Rent outstanding/ })
      .click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/rent`))
    await expect(attentionDialog(page)).toHaveCount(0)
  })

  test('No row when nothing needs attention', async ({ page }) => {
    await signIn(page, uniqueEmail('huomio'))
    await completeFlat(page, 'Kuusikuja 3 B 12')

    await expect(card(page, 'Kuusikuja 3 B 12')).toBeVisible()
    await expect(attentionRow(page)).toHaveCount(0)
  })
})
