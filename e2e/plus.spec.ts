// Kotivalo Plus and the free tier (openspec: plus). Plus comes from the test
// hook (`setPlus`); a new account is on the free tier.
import { expect, test } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { addFlat, archiveFlat, flatId, kuusikuja } from './support/flats'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'

const koivupolku = { ...kuusikuja, streetAddress: 'Koivupolku 7 A 4' }
const rantatie = { ...kuusikuja, streetAddress: 'Rantatie 12 C 30' }

test.describe("The free tier's flat limit", () => {
  test('The new flat page explains the limit', async ({ page }, testInfo) => {
    await signIn(page, uniqueEmail('ilmainen'), 'Annika')
    await addFlat(page, koivupolku)

    await page.goto('/properties/new')
    await waitForHydration(page)

    await expect(
      page.getByRole('heading', { name: 'The free version has one flat' }),
    ).toBeVisible()
    await expect(
      page.getByText('Kotivalo Plus has no limit on flats.'),
    ).toBeVisible()
    await expect(page.getByRole('textbox')).toHaveCount(0)
    await checkAccessibility(page, testInfo, 'free tier notice')

    await page.getByRole('link', { name: 'Back to flats' }).click()
    await expect(page).toHaveURL(/\/$/)
  })
})

test.describe('Restoring an archived flat', () => {
  test("Restoring over the free tier's limit is refused", async ({
    page,
  }, testInfo) => {
    await signIn(page, uniqueEmail('palautus'), 'Annika')
    await addFlat(page, rantatie)
    const id = await flatId(page, rantatie.streetAddress)
    await archiveFlat(page, id)
    await addFlat(page, koivupolku)
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)

    await page.getByRole('button', { name: 'Restore to your list' }).click()

    const alert = page.getByRole('alert')
    await expect(alert).toContainText('The free version has one flat')
    await expect(
      page.getByRole('button', { name: 'Restore to your list' }),
    ).toBeVisible()
    await checkAccessibility(page, testInfo, 'restore refused')
  })
})
