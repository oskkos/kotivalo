import { expect, test, type Locator, type Page } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { ownerWithFlat } from './support/sharing'
import { waitForHydration } from './support/sign-in'

// Wide screens run in the `desktop` project (1280 × 800); a describe sets
// another viewport for a tablet. The browser's language is English.

/** The page doesn't scroll sideways. */
async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

async function box(locator: Locator) {
  const result = await locator.boundingBox()
  if (result === null) {
    throw new Error('The element is not visible')
  }
  return result
}

/** The element is centred between `left` and `right`, within a pixel. */
function expectCentred(
  b: { x: number; width: number },
  left: number,
  right: number,
) {
  expect(Math.abs(b.x + b.width / 2 - (left + right) / 2)).toBeLessThanOrEqual(
    1,
  )
}

/** The space beside the side navigation, as `left` and `right`. */
function space(page: Page) {
  const width = page.viewportSize()?.width ?? 0
  return { left: 0, right: width }
}

test.describe('The content column on wide screens', () => {
  test('A form in a laptop window', async ({ page }, testInfo) => {
    await ownerWithFlat(page)
    await page.goto('/properties/new')
    await waitForHydration(page)

    const column = await box(page.locator('form'))
    const { left, right } = space(page)
    expect(column.width).toBe(560)
    expectCentred(column, left, right)
    const save = await box(page.getByRole('button', { name: 'Save flat' }))
    expect(save.width).toBeLessThanOrEqual(560)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'new flat form, laptop')
  })

  test('The flat details page in a laptop window', async ({
    page,
  }, testInfo) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)

    const main = await box(page.getByRole('main'))
    expect(main.width).toBeLessThanOrEqual(720)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'flat details, laptop')
  })

  test('Sign-in in a laptop window', async ({ page }, testInfo) => {
    await page.goto('/sign-in')
    await waitForHydration(page)

    const form = await box(page.locator('form'))
    expect(form.width).toBeLessThanOrEqual(560)
    expectCentred(form, 0, 1280)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'sign-in, laptop')
  })

  test('A dialog in a laptop window', async ({ page }, testInfo) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)
    await page.getByRole('button', { name: 'More actions' }).click()
    await page.getByRole('menuitem', { name: 'Archive flat' }).click()

    const dialog = page.getByRole('dialog', { name: 'Archive the flat?' })
    await expect(dialog).toBeVisible()
    expect((await box(dialog)).width).toBeLessThanOrEqual(560)
    await checkAccessibility(page, testInfo, 'archive dialog, laptop')
  })
})
