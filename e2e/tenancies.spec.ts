import { expect, test, type Page } from '@playwright/test'
import { openAmounts, setAmount } from './support/amounts'
import { checkAccessibility } from './support/axe'
import { addFlat, card } from './support/flats'
import { accepted, ownerWithFlat } from './support/sharing'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import { logEntry } from './support/transactions'
import {
  currentTenancyId,
  openRentMonth,
  recordPayment,
} from './support/rent-payments'
import {
  addEndedTenancy,
  openDepositReturn,
  recordDepositReturn,
} from './support/deposits'
import { pdfFile } from './support/documents'
import { flatWithRent, monthAgo } from './support/statistics'
import {
  addFee,
  addPerson,
  addTenant,
  aino,
  changeRent,
  fillTenant,
  openFee,
  setOccupants,
  setOneOffRent,
} from './support/tenancies'

// The tests' language is English, so the app is in English.

const nextYear = String(new Date().getFullYear() + 1)
const thisYear = new Date().getFullYear()
const lastYear = thisYear - 1
const monthName = (index: number) =>
  new Intl.DateTimeFormat('en-FI', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2026, index, 1)),
  )

/** A coming tenant: the contract defaults to not made. */
const sara = {
  name: 'Sara Niemi',
  start: `01/02/${nextYear}`,
  rent: '780',
  dueDay: '1',
}

test.describe('Adding a tenant', () => {
  test('Adding an open-ended tenancy', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    await expect(page.getByText('Active', { exact: true })).toBeVisible()
    await expect(page.getByText('Open-ended', { exact: true })).toBeVisible()
    await expect(page.getByText('12/02/2025')).toBeVisible()
    await expect(page.getByText('€890.00 a month')).toBeVisible()
    await expect(page.getByText('day 5 of the month')).toBeVisible()
  })

  test('Adding a fixed-term tenancy', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      name: 'Mikko Lehtinen',
      start: `01/01/${nextYear}`,
      termEnd: `31/12/${nextYear}`,
      contractMade: '20/11/2026',
      rent: '910',
    })
    await expect(
      page.getByRole('heading', { name: 'Mikko Lehtinen' }),
    ).toBeVisible()
    await expect(page.getByText(`Starts 01/01/${nextYear}`)).toBeVisible()
    await expect(page.getByText(`31/12/${nextYear}`)).toBeVisible()
  })

  test('Adding a tenant before the contract is made', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, sara)
    await expect(
      page.getByRole('heading', { name: 'Sara Niemi' }),
    ).toBeVisible()
    await expect(page.getByText(`Starts 01/02/${nextYear}`)).toBeVisible()
    await expect(page.getByText('Contract not made')).toBeVisible()
    await expect(page.getByText('Not yet', { exact: true })).toBeVisible()
  })

  test('a fixed-term tenancy can be followed by the next tenant', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      name: 'Mikko Lehtinen',
      start: `01/01/${nextYear}`,
      termEnd: `31/12/${nextYear}`,
      contractMade: '20/11/2026',
      rent: '910',
    })

    await page.getByRole('link', { name: 'Add a new tenant' }).click()

    await expect(page).toHaveURL(`/properties/${id}/tenancy/new`)
  })

  test('Adding an earlier tenancy with its ending', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await addTenant(page, id, {
      name: 'Pekka Virtanen',
      start: '01/06/2023',
      ending: { by: 'Tenant', noticeDate: '20/01/2025' },
    })
    // Aino's tenancy is still the current one; Pekka's ended before it.
    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    const others = page.getByRole('region', { name: 'Other tenancies' })
    await expect(others).toContainText('Pekka Virtanen')
    await expect(others).toContainText('28/02/2025')
  })
})

test.describe('Pointing to the charges after adding a tenant', () => {
  const chargesCard = (page: Page) =>
    page.getByRole('region', { name: 'Tenant added' })

  test('The first tenant of a flat without charges', async ({
    page,
  }, testInfo) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)

    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    await expect(
      chargesCard(page).getByRole('link', { name: 'Add the charges' }),
    ).toBeVisible()
    await expect(
      chargesCard(page).getByRole('link', { name: 'Add usage charges' }),
    ).toBeVisible()
    await checkAccessibility(page, testInfo, 'charges next card')
  })

  test('The card opens the charge amounts page', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await chargesCard(page)
      .getByRole('link', { name: 'Add the charges' })
      .click()

    await expect(page).toHaveURL(new RegExp(`/properties/${id}/amounts$`))
  })

  test('The card opens the usage charges page', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await chargesCard(page)
      .getByRole('link', { name: 'Add usage charges' })
      .click()

    await expect(page).toHaveURL(new RegExp(`/properties/${id}/usage-charges$`))
  })

  test('The card is not shown again', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await expect(chargesCard(page)).toBeVisible()

    await page.reload()
    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    await expect(chargesCard(page)).toHaveCount(0)

    await page.goto(`/properties/${id}`)
    await page.getByRole('link', { name: /Aino/ }).click()
    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    await expect(chargesCard(page)).toHaveCount(0)
  })

  test('A reload while the saved tenant is loading shows no card', async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    const id = await ownerWithFlat(page)
    // A slow connection: the address changes before the page has loaded, and
    // until then the history entry says that a tenant was added.
    await page.route('**/_serverFn/**', async (route) => {
      if (route.request().method() === 'GET') {
        await new Promise((resolve) => setTimeout(resolve, 700))
      }
      await route.continue()
    })
    await addTenant(page, id, aino)
    expect(
      await page.evaluate(() => JSON.stringify(window.history.state)),
    ).toContain('tenantAdded')

    await page.reload()
    await waitForHydration(page)
    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    await expect(chargesCard(page)).toHaveCount(0)
    // A server and browser that render differently is a React error (#418).
    expect(errors).toEqual([])
  })

  test('A flat with charges gets no card', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openAmounts(page, id)
    await setAmount(page, 'Maintenance charge', '214', '01/01/2026')
    await addTenant(page, id, aino)

    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    await expect(chargesCard(page)).toHaveCount(0)
  })
})

test.describe('The tenancy page', () => {
  test('The rent card with one rent', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    const card = page.getByRole('region', { name: 'Rent', exact: true })
    await expect(card).toContainText('€890.00 a month')
    await expect(card).toContainText('From 01/03/2025')
    await expect(card.getByRole('list', { name: 'Rent changes' })).toHaveCount(
      0,
    )
    await expect(card.getByRole('link', { name: 'Change' })).toBeVisible()
    await expect(
      card.getByRole('button', { name: 'Undo the latest change' }),
    ).toHaveCount(0)
  })

  test('A tenancy without fees', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    const fees = page.getByRole('region', { name: 'Fees on top of the rent' })
    await expect(fees).toContainText('Nothing is paid on top of the rent.')
    await expect(fees.getByRole('link', { name: 'Add a fee' })).toBeVisible()
  })

  test("The occupants and the fees with the month's total", async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await addFee(page, {
      kind: 'Water charge',
      amount: '22',
      from: '01/03/2025',
    })
    await addFee(page, {
      kind: 'Parking space',
      amount: '15',
      from: '01/03/2025',
    })
    await setOccupants(page, '2', '01/03/2025')
    const fees = page.getByRole('region', { name: 'Fees on top of the rent' })
    await expect(fees).toContainText('€22.00/occupant/month × 2')
    await expect(fees).toContainText('€44.00/month')
    await expect(fees).toContainText('€15.00/month')
    await expect(fees).toContainText('€949.00')
    await expect(page.getByRole('region', { name: 'Occupants' })).toContainText(
      '2',
    )
  })

  test('Opening the tenancy page from the details page', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)
    await page.getByRole('link', { name: /Tenancy.*Aino/ }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
  })

  test('A vacant flat offers to add a tenant', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      name: 'Mikko Lehtinen',
      start: '01/03/2025',
      termEnd: '31/12/2025',
      rent: '890',
    })
    await expect(
      page.getByRole('heading', { name: 'The flat is vacant' }),
    ).toBeVisible()
    await expect(
      page.getByText(/The previous tenancy ended on 31\/12\/2025\./),
    ).toBeVisible()
    await expect(page.getByText('Mikko Lehtinen')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Add tenant' })).toBeVisible()
  })

  test('Adding an earlier tenancy from the tenancy page', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page.getByRole('link', { name: 'Add an earlier tenancy' }).click()
    await expect(page).toHaveURL(`/properties/${id}/tenancy/new`)
    await expect(
      page.getByRole('heading', { name: 'New tenant' }),
    ).toBeVisible()
  })

  test('Correcting an earlier tenancy from the list', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await addTenant(page, id, {
      name: 'Pekka Virtanen',
      start: '01/06/2023',
      ending: { by: 'Tenant', noticeDate: '20/01/2025' },
    })
    await waitForHydration(page)
    await page
      .getByRole('region', { name: 'Other tenancies' })
      .getByRole('link', { name: /Pekka Virtanen/ })
      .click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy/[^/]+$`))
    await expect(
      page.getByRole('heading', { name: 'Pekka Virtanen' }),
    ).toBeVisible()
    await waitForHydration(page)
    await page.getByRole('link', { name: 'Edit the tenancy' }).click()
    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/tenancy/[^/]+/edit$`),
    )
    await expect(page.getByRole('textbox', { name: 'First name' })).toHaveValue(
      'Pekka',
    )
    await expect(page.getByRole('textbox', { name: 'Last name' })).toHaveValue(
      'Virtanen',
    )
  })

  test("A tenancy that hasn't started can't be ended", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      name: 'Mikko Lehtinen',
      start: `01/01/${nextYear}`,
      termEnd: `31/12/${nextYear}`,
      // Made today: the start's default would be in the future.
      contractMade: new Date().toLocaleDateString('en-GB'),
      rent: '910',
    })
    await expect(
      page.getByRole('heading', { name: 'Mikko Lehtinen' }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Edit the tenancy' }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'End tenancy' })).toHaveCount(0)
  })

  test("A member sees the tenancy but can't change it", async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser)
    await addTenant(page, id, aino)
    await jussi.goto(`/properties/${id}/tenancy`)
    await waitForHydration(jussi)
    await expect(
      jussi.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    await expect(
      jussi.getByRole('link', { name: 'Call: Aino Koski, 040 123 4567' }),
    ).toBeVisible()
    await expect(
      jussi.getByRole('link', { name: 'Edit the tenancy' }),
    ).toHaveCount(0)
    await expect(jussi.getByRole('link', { name: 'Add tenant' })).toHaveCount(0)
    await expect(
      jussi.getByRole('link', { name: 'Add an earlier tenancy' }),
    ).toHaveCount(0)
    await expect(
      jussi.getByRole('link', { name: 'One-off month' }),
    ).toHaveCount(0)
  })
})

test.describe('The tenancy page with one-off months', () => {
  const rentCard = (page: Page) =>
    page.getByRole('region', { name: 'Rent', exact: true })

  test('The rent card with a one-off month', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    const now = new Date()
    await setOneOffRent(page, {
      month: monthName(now.getMonth()),
      year: thisYear,
      amount: '600',
      note: 'Remontti',
    })

    const card = rentCard(page)
    await expect(card).toContainText('€890.00 a month')
    await expect(card).toContainText("This month's rent €600.00")
    await expect(card).toContainText('Remontti')
    const row = card
      .getByRole('list', { name: 'One-off months' })
      .getByRole('listitem')
    await expect(row).toContainText(
      `${monthName(now.getMonth())} ${String(thisYear)}`,
    )
    await expect(row).toContainText('usually €890.00')
    await row.getByRole('link').click()
    await waitForHydration(page)
    await expect(
      page.getByRole('textbox', { name: 'Rent for this month' }),
    ).toHaveValue('600.00')
  })

  test('Adding a one-off month from the rent card', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page
      .getByRole('region', { name: 'Rent', exact: true })
      .getByRole('link', { name: 'One-off month' })
      .click()
    await waitForHydration(page)
    await page.getByRole('combobox', { name: 'Month' }).selectOption('January')
    await page.getByRole('combobox', { name: 'Year' }).selectOption(nextYear)
    await expect(page.getByText('usually €890.00')).toBeVisible()
    await page.getByRole('textbox', { name: 'Rent for this month' }).fill('600')
    await expect(page.getByRole('status')).toContainText('-€290.00')
    await page.getByRole('button', { name: 'Save one-off month' }).click()
    await expect(page).toHaveURL(/\/tenancy$/)

    await expect(
      page
        .getByRole('region', { name: 'Rent', exact: true })
        .getByRole('list', { name: 'One-off months' }),
    ).toContainText(`January ${nextYear}`)
  })
})

test.describe('A one-off rent for a month', () => {
  test('A discount for one month', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await setOneOffRent(page, {
      month: 'December',
      year: lastYear,
      amount: '600',
      note: 'Remontti',
    })

    const card = page.getByRole('region', { name: 'Rent', exact: true })
    // The rent period is untouched: one rent, from the tenancy's start.
    await expect(card).toContainText('From 01/03/2025')
    await expect(card.getByRole('list', { name: 'Rent changes' })).toHaveCount(
      0,
    )
    await expect(
      card.getByRole('list', { name: 'One-off months' }),
    ).toContainText(`December ${String(lastYear)}€600.00`)
  })

  test("The rent periods' own amount is refused", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page
      .getByRole('region', { name: 'Rent', exact: true })
      .getByRole('link', { name: 'One-off month' })
      .click()
    await waitForHydration(page)
    await page.getByRole('combobox', { name: 'Month' }).selectOption('December')
    await page
      .getByRole('combobox', { name: 'Year' })
      .selectOption(String(lastYear))
    await page.getByRole('textbox', { name: 'Rent for this month' }).fill('890')
    await page.getByRole('button', { name: 'Save one-off month' }).click()
    await expect(
      page.getByText(
        "The amount is the same as the month's usual amount. Enter a different amount.",
      ),
    ).toBeVisible()
  })
})

test.describe('Removing a one-off rent', () => {
  test('Removing a discount', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await setOneOffRent(page, {
      month: 'December',
      year: lastYear,
      amount: '600',
    })
    await page
      .getByRole('region', { name: 'Rent', exact: true })
      .getByRole('list', { name: 'One-off months' })
      .getByRole('link')
      .click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Remove', exact: true }).click()
    await expect(
      page.getByText(
        `December ${String(lastYear)}: the amount goes back to €890.00.`,
      ),
    ).toBeVisible()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Remove' })
      .click()
    await expect(page).toHaveURL(/\/tenancy$/)

    await expect(
      page
        .getByRole('region', { name: 'Rent', exact: true })
        .getByRole('list', { name: 'One-off months' }),
    ).toHaveCount(0)
  })
})

test.describe('The rent of a new tenancy', () => {
  test("The rent starts on the tenancy's start day", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      name: 'Mikko Lehtinen',
      start: `15/01/${nextYear}`,
      termEnd: `31/12/${nextYear}`,
      contractMade: new Date().toLocaleDateString('en-GB'),
      rent: '910',
    })
    await expect(page.getByText('€910.00 a month')).toBeVisible()
  })
})

test.describe('Removing a tenancy added by mistake', () => {
  test('Removing a tenancy whose tenant withdrew', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      name: 'Mikko Lehtinen',
      start: `01/01/${nextYear}`,
      termEnd: `31/12/${nextYear}`,
      contractMade: new Date().toLocaleDateString('en-GB'),
      rent: '910',
    })
    await waitForHydration(page)
    await page.getByRole('link', { name: 'Edit the tenancy' }).click()
    await page.getByRole('button', { name: 'Remove tenancy' }).click()
    const dialog = page.getByRole('dialog', { name: 'Remove the tenancy?' })
    await expect(dialog).toContainText('Mikko Lehtinen')
    await dialog.getByRole('button', { name: 'Remove', exact: true }).click()

    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(
      page.getByRole('heading', { name: 'The flat is vacant' }),
    ).toBeVisible()
    await expect(page.getByText('Mikko Lehtinen')).toHaveCount(0)
  })

  test('Removing an earlier tenancy entered wrongly', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await addTenant(page, id, {
      name: 'Pekka Virtanen',
      start: '01/06/2023',
      rent: '820',
      ending: { by: 'Tenant', noticeDate: '20/01/2025' },
    })
    await waitForHydration(page)
    const others = page.getByRole('region', { name: 'Other tenancies' })
    await others.getByRole('link', { name: /Pekka Virtanen/ }).click()
    await expect(
      page.getByRole('heading', { name: 'Pekka Virtanen' }),
    ).toBeVisible()
    await waitForHydration(page)
    await page.getByRole('link', { name: 'Edit the tenancy' }).click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Remove tenancy' }).click()
    const dialog = page.getByRole('dialog', { name: 'Remove the tenancy?' })
    await expect(dialog).toContainText('Pekka Virtanen')
    await expect(dialog).toContainText('01/06/2023')
    await expect(dialog).toContainText('really ended, end it instead')
    await dialog.getByRole('button', { name: 'Remove', exact: true }).click()

    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(page.getByText('Aino Koski').first()).toBeVisible()
    await expect(page.getByText('Pekka Virtanen')).toHaveCount(0)
  })

  test('Removing the current tenancy added to the wrong flat', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await waitForHydration(page)
    await page.getByRole('link', { name: 'Edit the tenancy' }).click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Remove tenancy' }).click()
    const dialog = page.getByRole('dialog', { name: 'Remove the tenancy?' })
    await dialog.getByRole('button', { name: 'Remove', exact: true }).click()

    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(
      page.getByRole('heading', { name: 'The flat is vacant' }),
    ).toBeVisible()
    await expect(page.getByText('Aino Koski')).toHaveCount(0)
  })

  test("A tenancy with a deposit return can't be removed", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addEndedTenancy(page, id)
    await openDepositReturn(page)
    await recordDepositReturn(page)
    await waitForHydration(page)
    await page.getByRole('link', { name: 'Edit the tenancy' }).click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Remove tenancy' }).click()
    const dialog = page.getByRole('dialog', { name: 'Remove the tenancy?' })
    await dialog.getByRole('button', { name: 'Remove', exact: true }).click()

    await expect(dialog).toContainText('The tenancy has a deposit return')
    await expect(page).toHaveURL(/\/edit$/)
  })
})

test.describe('Correcting a tenancy', () => {
  test("Correcting the tenant's phone number", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page.getByRole('link', { name: 'Edit the tenancy' }).click()
    await waitForHydration(page)
    const phone = page.getByRole('textbox', { name: 'Phone' })
    await phone.clear()
    await phone.fill('040 765 4321')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(
      page.getByRole('link', { name: 'Call: Aino Koski, 040 765 4321' }),
    ).toBeVisible()
  })

  test('Undoing a contract marked made by mistake', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      name: 'Sara Niemi',
      start: new Date().toLocaleDateString('en-GB'),
      rent: '780',
      dueDay: '1',
    })
    await expect(page.getByText('Not yet', { exact: true })).toBeHidden()
    await page.getByRole('link', { name: 'Edit the tenancy' }).click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Not yet', exact: true }).click()
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(page.getByText('Not yet', { exact: true })).toBeVisible()
  })

  test("Changing an earlier tenancy's rent from its correction form", async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await addTenant(page, id, {
      name: 'Pekka Virtanen',
      start: '01/06/2023',
      rent: '820',
      ending: { by: 'Tenant', noticeDate: '20/01/2025' },
    })
    await waitForHydration(page)
    const others = page.getByRole('region', { name: 'Other tenancies' })
    await others.getByRole('link', { name: /Pekka Virtanen/ }).click()
    await expect(
      page.getByRole('heading', { name: 'Pekka Virtanen' }),
    ).toBeVisible()
    await waitForHydration(page)
    await page.getByRole('link', { name: 'Edit the tenancy' }).click()
    await waitForHydration(page)
    await page.getByRole('link', { name: 'Change rent' }).click()
    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/tenancy/[^/]+/rent$`),
    )
    await waitForHydration(page)
    await page
      .getByRole('textbox', { name: 'New amount (€/month)' })
      .fill('850')
    await page.getByRole('textbox', { name: 'Valid from' }).fill('01/06/2024')
    await page.getByRole('button', { name: 'Save change' }).click()
    // Back to the tenancy's own page.
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy/[^/]+$`))
    await expect(
      page.getByRole('region', { name: 'Rent', exact: true }),
    ).toContainText('€850.00 a month')
  })
})

/** dd/mm/yyyy of a date, as the English UI writes it. */
const typed = (date: Date) =>
  `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getFullYear())}`

/** The last day of next month: a month's notice given today. */
const endOfNextMonth = () => {
  const today = new Date()
  return typed(new Date(today.getFullYear(), today.getMonth() + 2, 0))
}

test.describe('Ending a tenancy', () => {
  test('The tenant gives notice', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page.getByRole('link', { name: 'End tenancy' }).click()
    await waitForHydration(page)
    const lastDay = page.getByRole('textbox', {
      name: 'Last day of the tenancy',
    })
    await expect(lastDay).toHaveValue(endOfNextMonth())
    await page.getByRole('button', { name: 'End tenancy' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(
      page.getByText(`Notice given · ends ${endOfNextMonth()}`),
    ).toBeVisible()
    await expect(
      page.getByText(`Tenant's notice, ${typed(new Date())}`),
    ).toBeVisible()
  })
})

test.describe('Ending a fixed-term tenancy early', () => {
  test('Ending a fixed term by agreement', async ({ page }) => {
    const id = await ownerWithFlat(page)
    const year = new Date().getFullYear()
    await addTenant(page, id, {
      name: 'Mikko Lehtinen',
      start: `01/01/${String(year)}`,
      termEnd: `31/12/${String(year + 1)}`,
      rent: '910',
    })
    await page.getByRole('link', { name: 'End tenancy' }).click()
    await waitForHydration(page)
    await expect(
      page.getByRole('button', { name: 'By agreement' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await page
      .getByRole('textbox', { name: 'Last day of the tenancy' })
      .fill(endOfNextMonth())
    await page.getByRole('button', { name: 'End tenancy' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(
      page.getByText(`Notice given · ends ${endOfNextMonth()}`),
    ).toBeVisible()
  })
})

test.describe('Cancelling an ending', () => {
  test("Cancelling the tenant's notice", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page.getByRole('link', { name: 'End tenancy' }).click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'End tenancy' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await page.getByRole('button', { name: 'Cancel the ending' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Cancel the ending' })
      .click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByText('Active', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'End tenancy' })).toBeVisible()
  })
})

test.describe('Listing flats', () => {
  test('The card shows the tenancy status', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await addFlat(page, {
      streetAddress: 'Koivupolku 7 A 4',
      postcode: '33100',
      city: 'Tampere',
      rooms: '1 room',
      floorArea: '32',
    })
    await addTenant(page, id, aino)
    await page.getByRole('link', { name: 'End tenancy' }).click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'End tenancy' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await page.goto('/')
    await waitForHydration(page)
    const kuusikujaCard = card(page, 'Kuusikuja')
    await expect(kuusikujaCard).toContainText(
      `Notice given · ends ${endOfNextMonth().slice(0, 5)}`,
    )
    await expect(kuusikujaCard).toContainText('Aino')
    await expect(card(page, 'Koivupolku 7 A 4')).toContainText('Vacant')
  })

  test('The card shows a contract not made', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, sara)
    await page.goto('/')
    await expect(card(page, 'Kuusikuja')).toContainText(
      'Vacant · new tenant from 01/02',
    )
    await expect(card(page, 'Kuusikuja')).toContainText('Contract not made')
  })
})

test.describe("Marking a tenancy's contract made", () => {
  const today = new Date().toLocaleDateString('en-GB', {
    timeZone: 'Europe/Helsinki',
  })

  test('Marking the contract made', async ({ page }, testInfo) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, sara)
    await waitForHydration(page)
    await page
      .getByRole('button', { name: 'Mark the contract as made' })
      .click()
    const dialog = page.getByRole('dialog')
    await expect(
      dialog.getByRole('textbox', { name: 'Contract made' }),
    ).toHaveValue(today)
    await checkAccessibility(page, testInfo, 'contract made dialog')
    await dialog.getByRole('button', { name: 'Mark as made' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText(today, { exact: true })).toBeVisible()
    await expect(page.getByText('Contract not made')).toBeHidden()
    await expect(
      page.getByRole('button', { name: 'Mark the contract as made' }),
    ).toBeHidden()
  })

  test('Marking the contract made with the signed lease', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, sara)
    await waitForHydration(page)
    await page
      .getByRole('button', { name: 'Mark the contract as made' })
      .click()
    const dialog = page.getByRole('dialog')
    await dialog
      .getByLabel('Take a photo or choose a file')
      .setInputFiles(pdfFile('vuokrasopimus_sara.pdf'))
    await dialog.getByRole('button', { name: 'Mark as made' }).click()
    await expect(dialog).toBeHidden()
    const lease = page.getByRole('region', { name: 'Lease', exact: true })
    await expect(lease).toContainText('Lease Sara Niemi')
    await expect(lease).toContainText(`${today} · PDF`)
  })

  test("A member can't mark a contract made", async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser)
    await addTenant(page, id, sara)
    await jussi.goto(`/properties/${id}/tenancy`)
    await waitForHydration(jussi)
    await expect(jussi.getByText('Contract not made')).toBeVisible()
    await expect(
      jussi.getByRole('button', { name: 'Mark the contract as made' }),
    ).toHaveCount(0)
  })
})

test.describe("Changing a tenancy's rent", () => {
  test('Raising the rent from March', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await changeRent(page, '920', `01/03/${nextYear}`)
    const rent = page.getByRole('region', { name: 'Rent', exact: true })
    await expect(rent).toContainText('€890.00 a month')
    await expect(rent).toContainText(`From 01/03/${nextYear}: €920.00/month`)
    await expect(
      rent.getByRole('list', { name: 'Rent changes' }).getByRole('listitem'),
    ).toHaveText([`From 01/03/${nextYear}€920.00`, 'From 01/03/2025€890.00'])
  })
})

test.describe("Undoing a tenancy's rent change", () => {
  test('Undoing a rent increase', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await changeRent(page, '920', `01/03/${nextYear}`)
    const rent = page.getByRole('region', { name: 'Rent', exact: true })
    await rent.getByRole('button', { name: 'Undo the latest change' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('€890.00')
    await dialog.getByRole('button', { name: 'Undo change' }).click()
    await expect(dialog).toBeHidden()
    await expect(rent).not.toContainText('€920.00')
    await expect(
      rent.getByRole('button', { name: 'Undo the latest change' }),
    ).toHaveCount(0)
  })
})

test.describe('Changing the occupants', () => {
  test('A second occupant moves in', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await setOccupants(page, '2', `01/03/${nextYear}`)
    const occupants = page.getByRole('region', { name: 'Occupants' })
    await expect(occupants).toContainText('1')
    await expect(occupants).toContainText(`From 01/03/${nextYear}: 2`)
  })

  test("Correcting the occupants on the tenancy's start", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await setOccupants(page, '2', '01/03/2025')
    const occupants = page.getByRole('region', { name: 'Occupants' })
    await expect(occupants).toContainText('From 01/03/2025')
    await expect(occupants.getByText('2', { exact: true })).toBeVisible()
    await expect(
      occupants.getByRole('button', { name: 'Undo the latest change' }),
    ).toHaveCount(0)
  })

  test('Undoing an occupants change', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await setOccupants(page, '2', `01/03/${nextYear}`)
    const occupants = page.getByRole('region', { name: 'Occupants' })
    await occupants
      .getByRole('button', { name: 'Undo the latest change' })
      .click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('(from 01/03/2025)')
    await dialog.getByRole('button', { name: 'Undo change' }).click()
    await expect(dialog).toBeHidden()
    await expect(occupants).not.toContainText(`From 01/03/${nextYear}`)
  })

  test("A member can't change the occupants", async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser)
    await addTenant(page, id, aino)
    await jussi.goto(`/properties/${id}/tenancy`)
    await expect(jussi.getByRole('region', { name: 'Occupants' })).toBeVisible()
    await expect(
      jussi.getByRole('button', { name: 'Change the number of occupants' }),
    ).toHaveCount(0)
  })
})

// Paid months a fee reopens ("Adding a tenant fee", "Changing a tenant fee").
// A flat whose tenant moved in on the 1st three months ago at 890 €, with
// the last two full months paid; on the Tenancy page.
const paidFlat = async (page: Page) => {
  await signIn(page, uniqueEmail('reopen'), 'Annika')
  const id = await flatWithRent(page, { months: 2 })
  await page.goto(`/properties/${id}/tenancy`)
  return id
}
const openAddFee = async (page: Page) => {
  await waitForHydration(page)
  await page
    .getByRole('region', { name: 'Fees on top of the rent' })
    .getByRole('link', { name: 'Add a fee' })
    .click()
  await waitForHydration(page)
}
const notice = (page: Page) => page.getByText(/marked as paid become/)

test.describe('Adding a tenant fee', () => {
  test('Adding a parking fee', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page
      .getByRole('region', { name: 'Fees on top of the rent' })
      .getByRole('link', { name: 'Add a fee' })
      .click()
    await waitForHydration(page)
    await page
      .getByRole('button', { name: 'Parking space', exact: true })
      .click()
    await page.getByRole('textbox', { name: /^Amount/ }).fill('15')
    await page.getByRole('textbox', { name: 'Valid from' }).fill('01/03/2025')
    await expect(page.getByRole('status')).toContainText('€905.00/month')
    await page.getByRole('button', { name: 'Add fee' }).click()
    await expect(page).toHaveURL(/\/tenancy$/)
    const fees = page.getByRole('region', { name: 'Fees on top of the rent' })
    await expect(fees).toContainText('Parking space')
    await expect(fees).toContainText('€15.00/month')
    await expect(fees).toContainText('From 01/03/2025')
    await expect(fees).toContainText('€905.00')
  })

  test('Other fee with a description', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await addFee(page, {
      kind: 'Other',
      description: 'Laundry room',
      basis: 'Fixed',
      amount: '10',
      from: '01/03/2025',
    })
    const fees = page.getByRole('region', { name: 'Fees on top of the rent' })
    await expect(fees).toContainText('Laundry room')
    await expect(fees).toContainText('€10.00/month')
  })

  test('Tenant water charge entries are warned about', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    for (const date of ['05/04/2025', '05/05/2025', '05/06/2025']) {
      await logEntry(page, id, {
        type: 'Income',
        category: 'Water charges from the tenant',
        amount: '44',
        date,
      })
    }
    await page.goto(`/properties/${id}/tenancy`)
    await waitForHydration(page)
    await page
      .getByRole('region', { name: 'Fees on top of the rent' })
      .getByRole('link', { name: 'Add a fee' })
      .click()
    await waitForHydration(page)
    await page.getByRole('textbox', { name: 'Valid from' }).fill('01/03/2025')
    await expect(
      page.getByText(
        'Tenant water charge entries from 01/03/2025: 3, €132.00 in all.',
      ),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Open the entries' }),
    ).toHaveAttribute('href', `/properties/${id}/transactions`)
  })

  test('A fee that reopens paid months', async ({ page }) => {
    const id = await paidFlat(page)
    await openAddFee(page)
    await page
      .getByRole('button', { name: 'Water charge', exact: true })
      .click()
    await page.getByRole('textbox', { name: /^Amount/ }).fill('22')
    await page
      .getByRole('textbox', { name: 'Valid from' })
      .fill(monthAgo(3).typed(1))
    await expect(
      page.getByText('2 months marked as paid become partly paid.'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Add fee' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, monthAgo(1).month)
    await expect(
      page.getByRole('region', { name: "The month's rent" }),
    ).toContainText('Partly paid')
  })

  test('A fee that reopens no paid month', async ({ page }) => {
    await paidFlat(page)
    await openAddFee(page)
    await page
      .getByRole('button', { name: 'Water charge', exact: true })
      .click()
    await page.getByRole('textbox', { name: /^Amount/ }).fill('22')
    await page
      .getByRole('textbox', { name: 'Valid from' })
      .fill(monthAgo(0).typed(1))
    await expect(page.getByText(/From .* the tenant pays/)).toBeVisible()
    await expect(notice(page)).toBeHidden()
  })
})

test.describe('Changing a tenant fee', () => {
  test('The tenant gives up the parking space', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await addFee(page, {
      kind: 'Parking space',
      amount: '15',
      from: '01/03/2025',
    })
    await openFee(page, 'Parking space')
    await page.getByRole('button', { name: 'Ending' }).click()
    await page
      .getByRole('textbox', { name: 'Valid from' })
      .fill(`01/01/${nextYear}`)
    await page.getByRole('button', { name: 'Save change' }).click()
    await expect(page).toHaveURL(/\/tenancy$/)
    const fees = page.getByRole('region', { name: 'Fees on top of the rent' })
    await expect(fees).toContainText('€15.00/month')
    await expect(fees).toContainText(`From 01/01/${nextYear}: €0.00/month`)
  })

  test('An ended fee is listed apart', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await addFee(page, {
      kind: 'Parking space',
      amount: '15',
      from: '01/03/2025',
    })
    await openFee(page, 'Parking space')
    await page.getByRole('button', { name: 'Ending' }).click()
    await page.getByRole('textbox', { name: 'Valid from' }).fill('01/04/2025')
    await page.getByRole('button', { name: 'Save change' }).click()
    await expect(page).toHaveURL(/\/tenancy$/)
    const fees = page.getByRole('region', { name: 'Fees on top of the rent' })
    await expect(fees).toContainText('Ended fees')
    await expect(fees).toContainText('Ended 31/03/2025')
    await expect(fees).not.toContainText('€905.00')
  })

  test('A raised fee reopens paid months', async ({ page }) => {
    const id = await paidFlat(page)
    await addFee(page, {
      kind: 'Parking space',
      amount: '15',
      from: monthAgo(3).typed(1),
    })
    // The parking fee paid on top, so both months are paid in full again.
    const tenancy = await currentTenancyId(page, id)
    for (const ago of [2, 1]) {
      await openRentMonth(page, id, tenancy, monthAgo(ago).month)
      await recordPayment(page, {
        amount: '15',
        paidOn: monthAgo(ago).typed(3),
      })
    }
    await page.goto(`/properties/${id}/tenancy`)
    await openFee(page, 'Parking space')
    await page.getByRole('textbox', { name: /^Amount/ }).fill('20')
    await page
      .getByRole('textbox', { name: 'Valid from' })
      .fill(monthAgo(2).typed(1))
    await expect(
      page.getByText('2 months marked as paid become partly paid.'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Ending' }).click()
    await expect(notice(page)).toBeHidden()
  })
})

test.describe('Undoing a tenant fee change', () => {
  test("Undoing a fee's ending", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await addFee(page, {
      kind: 'Parking space',
      amount: '15',
      from: '01/03/2025',
    })
    await openFee(page, 'Parking space')
    await page.getByRole('button', { name: 'Ending' }).click()
    await page
      .getByRole('textbox', { name: 'Valid from' })
      .fill(`01/01/${nextYear}`)
    await page.getByRole('button', { name: 'Save change' }).click()
    await expect(page).toHaveURL(/\/tenancy$/)
    await openFee(page, 'Parking space')
    await page.getByRole('button', { name: 'Undo the latest change' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('€15.00')
    await dialog.getByRole('button', { name: 'Undo change' }).click()
    await expect(page).toHaveURL(/\/tenancy$/)
    await expect(
      page.getByRole('region', { name: 'Fees on top of the rent' }),
    ).not.toContainText('€0.00/month')
  })

  test("Undoing a fee's only amount removes it", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await addFee(page, { kind: 'Sauna', amount: '10', from: '01/03/2025' })
    await openFee(page, 'Sauna')
    await page.getByRole('button', { name: 'Undo the latest change' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Undo change' }).click()
    await expect(page).toHaveURL(/\/tenancy$/)
    await expect(
      page.getByRole('region', { name: 'Fees on top of the rent' }),
    ).toContainText('Nothing is paid on top of the rent.')
  })
})

test.describe('Occupants and fees of a new tenancy', () => {
  test('A checked fee is copied to the new tenancy', async ({ page }) => {
    const id = await ownerWithFlat(page)
    const thisYear = String(new Date().getFullYear())
    await addTenant(page, id, { ...aino, termEnd: `31/12/${thisYear}` })
    await addFee(page, {
      kind: 'Water charge',
      amount: '22',
      from: '01/03/2025',
    })
    await addFee(page, {
      kind: 'Parking space',
      amount: '15',
      from: '01/03/2025',
    })
    await page.goto(`/properties/${id}/tenancy/new`)
    await waitForHydration(page)
    await page
      .getByRole('textbox', { name: 'Starts' })
      .fill(`01/01/${nextYear}`)
    await expect(
      page.getByRole('checkbox', { name: 'Water charge · €22.00/occupant' }),
    ).not.toBeChecked()
    await expect(
      page.getByRole('checkbox', { name: 'Parking space · €15.00' }),
    ).not.toBeChecked()
    await page.getByRole('textbox', { name: 'First name' }).fill('Mikko')
    await page.getByRole('textbox', { name: 'Last name' }).fill('Lehtinen')
    const today = new Date()
    // A start after today defaults to a contract not made.
    await page.getByRole('button', { name: 'Made', exact: true }).click()
    await page
      .getByRole('textbox', { name: 'Contract made' })
      .fill(
        `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getFullYear())}`,
      )
    await page.getByRole('textbox', { name: 'Monthly rent (€)' }).fill('890')
    await page.getByRole('textbox', { name: 'Occupants' }).fill('2')
    await page.getByRole('textbox', { name: 'Due day' }).fill('5')
    await page
      .getByRole('checkbox', { name: 'Water charge · €22.00/occupant' })
      .check()
    await expect(page.getByRole('status')).toContainText('€934.00')
    await page.getByRole('button', { name: 'Save tenant' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(page.getByText('Mikko Lehtinen')).toBeVisible()
  })

  test('The occupants of a new tenancy', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, { ...aino, occupants: '2' })
    await expect(
      page
        .getByRole('region', { name: 'Occupants' })
        .getByText('2', { exact: true }),
    ).toBeVisible()
  })
})

const mikko = { name: 'Mikko Lehtinen', email: 'mikko@example.com' }
const couple = {
  name: 'Aino Koski',
  phone: '040 123 4567',
  start: '01/03/2025',
  others: [mikko],
}

test.describe('The tenants of a tenancy', () => {
  test('Adding a couple as tenants', async ({ page }, testInfo) => {
    const id = await ownerWithFlat(page)
    await fillTenant(page, id, couple)
    await checkAccessibility(page, testInfo, 'new tenant form, two tenants')
    await page.getByRole('button', { name: 'Save tenant' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(
      page.getByRole('heading', { name: 'Aino Koski and Mikko Lehtinen' }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Call: Aino Koski, 040 123 4567' }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', {
        name: 'Send an email: Mikko Lehtinen, mikko@example.com',
      }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: /^Call: / })).toHaveCount(1)
  })

  test('Adding a second tenant to an existing tenancy', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page.getByRole('link', { name: 'Edit the tenancy' }).click()
    await waitForHydration(page)
    await addPerson(page, mikko)
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(
      page.getByRole('heading', { name: 'Aino Koski and Mikko Lehtinen' }),
    ).toBeVisible()
  })

  test('Removing a tenant added by mistake', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, couple)
    await page.getByRole('link', { name: 'Edit the tenancy' }).click()
    await waitForHydration(page)
    await expect(
      page.getByText(/Keep a tenant who has moved out on the list/),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Remove tenant 1' }).click()
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(
      page.getByRole('heading', { name: 'Mikko Lehtinen', exact: true }),
    ).toBeVisible()
    await expect(page.getByText('Aino')).toHaveCount(0)
  })
})

test.describe("How a tenancy's tenants are named", () => {
  test('A couple on the flats list', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, couple)
    await page.goto('/')
    await expect(card(page, 'Kuusikuja 3 B 12')).toContainText('Aino and Mikko')
    await expect(card(page, 'Kuusikuja 3 B 12')).not.toContainText('Koski')
  })
})

test.describe("A note on the tenant's contact details", () => {
  const note = 'Phone and email are optional. Save them only if you use them.'

  test('The new tenant form explains the contact fields', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}/tenancy/new`)
    await expect(page.getByText(note)).toBeVisible()

    // Saving without a phone or email succeeds.
    await addTenant(page, id, {
      name: 'Aino Koski',
      start: '01/03/2025',
    })
    await expect(page.getByText('Aino Koski').first()).toBeVisible()
  })

  test('The correction form explains the contact fields', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page.getByRole('link', { name: 'Edit the tenancy' }).click()

    await expect(page.getByText(note)).toBeVisible()
  })
})

test.describe('The page of another tenancy', () => {
  const ended = {
    ...aino,
    start: '01/10/2025',
    rent: '850',
    occupants: '2',
    ending: {
      by: 'Tenant',
      noticeDate: '01/11/2025',
      lastDay: '31/12/2025',
    },
  }
  const openAino = async (page: Page) => {
    await waitForHydration(page)
    await page
      .getByRole('region', { name: 'Other tenancies' })
      .getByRole('link', { name: /Aino Koski/ })
      .click()
    await expect(page).toHaveURL(/\/tenancy\/[^/]+$/)
    await waitForHydration(page)
  }
  const feesCard = (page: Page) =>
    page.getByRole('region', { name: 'Fees on top of the rent' })

  test('Opening an ended tenancy from the list', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, ended)
    await openAino(page)
    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    await expect(page.getByText('Ended 31/12/2025')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Occupants' })).toContainText(
      '2',
    )
    await expect(
      page.getByRole('region', { name: 'Rent', exact: true }),
    ).toContainText('€850.00 a month')
    await expect(feesCard(page)).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Deposit', exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('region', { name: 'Lease' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'End tenancy' })).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Cancel the ending' }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('region', { name: 'Rent invoice' }),
    ).toHaveCount(0)
  })

  test('Adding a water fee to an ended tenancy', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, ended)
    await openAino(page)
    await addFee(page, {
      kind: 'Water charge',
      amount: '22',
      from: '01/10/2025',
    })
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy/[^/]+$`))
    await expect(feesCard(page)).toContainText('Water charge')
    await expect(feesCard(page)).toContainText('€44.00/month')
    await expect(feesCard(page)).toContainText('€22.00/occupant/month × 2')
    await expect(feesCard(page)).toContainText('From 01/10/2025')
    await expect(feesCard(page)).toContainText(
      'Total per month when the tenancy ended',
    )
    await expect(feesCard(page)).toContainText('€894.00')
  })

  test('Undoing a fee of an ended tenancy', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, ended)
    await openAino(page)
    await addFee(page, {
      kind: 'Water charge',
      amount: '22',
      from: '01/10/2025',
    })
    await openFee(page, 'Water charge')
    await page.getByRole('button', { name: 'Undo the latest change' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Undo change' })
      .click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy/[^/]+$`))
    await expect(feesCard(page)).toContainText(
      'Nothing is paid on top of the rent.',
    )
  })

  test('A one-off rent form of an ended tenancy', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, ended)
    await openAino(page)
    await page.getByRole('link', { name: 'One-off month' }).click()
    await waitForHydration(page)
    await expect(
      page.getByRole('combobox', { name: 'Month' }).locator('option:checked'),
    ).toHaveText('December')
    await expect(
      page.getByRole('combobox', { name: 'Year' }).locator('option:checked'),
    ).toHaveText('2025')
  })

  test('A coming tenancy has its page', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, { ...aino, termEnd: `31/12/${String(thisYear)}` })
    await addTenant(page, id, {
      name: 'Mikko Lehtinen',
      start: `01/01/${nextYear}`,
      termEnd: `31/12/${nextYear}`,
      contractMade: '20/11/2026',
      rent: '910',
    })
    await waitForHydration(page)
    await page
      .getByRole('region', { name: 'Other tenancies' })
      .getByRole('link', { name: /Mikko Lehtinen/ })
      .click()
    await expect(page).toHaveURL(/\/tenancy\/[^/]+$/)
    await expect(
      page.getByRole('heading', { name: 'Mikko Lehtinen' }),
    ).toBeVisible()
    await expect(page.getByText(`Starts 01/01/${nextYear}`)).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Rent', exact: true }),
    ).toContainText('€910.00 a month')
    // A fixed term without a recorded ending has none to edit.
    await expect(
      page.getByRole('link', { name: 'Edit the ending' }),
    ).toHaveCount(0)
  })

  test("The current tenancy's address leads to the Tenancy page", async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    const href = await page
      .getByRole('link', { name: 'Edit the tenancy' })
      .getAttribute('href')
    const tenancyId = /\/tenancy\/([^/]+)\/edit$/.exec(href ?? '')?.[1] ?? ''
    await page.goto(`/properties/${id}/tenancy/${tenancyId}`)
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
  })

  test("A member sees an ended tenancy but can't change it", async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser)
    await addTenant(page, id, ended)
    await jussi.goto(`/properties/${id}/tenancy`)
    await openAino(jussi)
    await expect(
      jussi.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    await expect(jussi.getByText('Ended 31/12/2025')).toBeVisible()
    await expect(
      jussi.getByRole('link', { name: 'Edit the tenancy' }),
    ).toHaveCount(0)
    await expect(jussi.getByRole('link', { name: 'Add a fee' })).toHaveCount(0)
    await expect(jussi.getByRole('link', { name: 'Change' })).toHaveCount(0)
    await expect(
      jussi.getByRole('link', { name: 'One-off month' }),
    ).toHaveCount(0)
    for (const name of [
      'Edit the ending',
      'Undo the latest change',
      'Add the lease',
      'Record the return',
    ]) {
      await expect(jussi.getByRole('link', { name })).toHaveCount(0)
      await expect(jussi.getByRole('button', { name })).toHaveCount(0)
    }
  })

  test("A user without access can't open a tenancy", async ({
    page,
    browser,
  }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, ended)
    const href = await page
      .getByRole('region', { name: 'Other tenancies' })
      .getByRole('link', { name: /Aino Koski/ })
      .getAttribute('href')
    const pekka = await browser.newPage()
    await signIn(pekka, uniqueEmail('pekka'), 'Pekka')
    await pekka.goto(href ?? '')
    await expect(
      pekka.getByRole('heading', { name: 'Tenancy not found' }),
    ).toBeVisible()
  })
})

test.describe('Correcting an ending', () => {
  const ended = {
    ...aino,
    ending: {
      by: 'Tenant',
      noticeDate: '01/11/2025',
      lastDay: '31/12/2025',
    },
  }
  /** Opens Aino's page from the other tenancies and the correction form. */
  const editAinoEnding = async (page: Page) => {
    await waitForHydration(page)
    await page
      .getByRole('region', { name: 'Other tenancies' })
      .getByRole('link', { name: /Aino Koski/ })
      .click()
    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    await waitForHydration(page)
    await page.getByRole('link', { name: 'Edit the ending' }).click()
    await expect(
      page.getByRole('heading', { name: 'Edit the ending' }),
    ).toBeVisible()
    await waitForHydration(page)
  }
  const lastDay = (page: Page) =>
    page.getByRole('textbox', { name: 'Last day of the tenancy' })
  /** The last day of the month after next, as typed. */
  const endOfMonthAfterNext = () => {
    const today = new Date()
    return typed(new Date(today.getFullYear(), today.getMonth() + 3, 0))
  }

  test('Correcting the last rent day of an ended tenancy', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, ended)
    await editAinoEnding(page)
    await expect(
      page.getByRole('button', { name: 'Tenant', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page.getByRole('textbox', { name: 'Notice date' }),
    ).toHaveValue('01/11/2025')
    await expect(lastDay(page)).toHaveValue('31/12/2025')
    await lastDay(page).fill('15/12/2025')
    await page.getByRole('button', { name: 'Save the ending' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy/[^/]+$`))
    await expect(page.getByText('Ended 15/12/2025')).toBeVisible()
  })

  test('Correcting who gave notice', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, ended)
    await editAinoEnding(page)
    await page.getByRole('button', { name: 'By agreement' }).click()
    await page
      .getByRole('textbox', { name: 'Date agreed or decided' })
      .fill('20/11/2025')
    await expect(lastDay(page)).toHaveValue('31/12/2025')
    await page.getByRole('button', { name: 'Save the ending' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy/[^/]+$`))
    await expect(page.getByText('Ended 31/12/2025')).toBeVisible()
    await expect(page.getByText('By agreement, 20/11/2025')).toBeVisible()
  })

  test('Correcting an ending before the last rent day', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page.getByRole('link', { name: 'End tenancy' }).click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'End tenancy' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await waitForHydration(page)
    await page.getByRole('link', { name: 'Edit the ending' }).click()
    await waitForHydration(page)
    await expect(lastDay(page)).toHaveValue(endOfNextMonth())
    await lastDay(page).fill(endOfMonthAfterNext())
    await page.getByRole('button', { name: 'Save the ending' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(
      page.getByText(`Notice given · ends ${endOfMonthAfterNext()}`),
    ).toBeVisible()
  })

  test('A corrected ending makes the tenancy current again', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, ended)
    await expect(page.getByText('The flat is vacant')).toBeVisible()
    await editAinoEnding(page)
    await lastDay(page).fill(endOfNextMonth())
    await page.getByRole('button', { name: 'Save the ending' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
    await expect(
      page.getByText(`Notice given · ends ${endOfNextMonth()}`),
    ).toBeVisible()
  })
})

test.describe("A tenancy's cards in two columns on wide screens", () => {
  test('The tenancy page on a phone', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page.goto(`/properties/${id}/tenancy`)

    const details = page.getByRole('region', { name: aino.name })
    const rent = page.getByRole('region', { name: 'Rent', exact: true })
    const [above, below] = [
      await details.boundingBox(),
      await rent.boundingBox(),
    ]
    expect((above?.y ?? 0) + (above?.height ?? 0)).toBeLessThan(below?.y ?? 0)
    await expect(
      details.getByRole('link', { name: 'Edit the tenancy' }),
    ).toBeVisible()
  })
})
