// What a member with recording rights may do (openspec: sharing): Annika's
// Plus covers Kuusikuja, and Jussi is its member. The app is in English.
import { expect, test } from '@playwright/test'
import { accepted, grantRecording } from './support/sharing'
import { logEntry } from './support/transactions'
import { waitForHydration } from './support/sign-in'

test.describe('What a member with recording rights may do', () => {
  test('A member with recording rights logs an entry', async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser, { plus: true })
    await grantRecording(page, id)

    await logEntry(jussi, id, {
      category: 'Water charges to the housing company',
      amount: '45,00',
      date: '10/11/2026',
    })

    await expect(jussi.getByText('€45.00').first()).toBeVisible()
  })

  test('A member without recording rights sees how to get them', async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser, { plus: true })

    await jussi.goto(`/properties/${id}/transactions`)
    await waitForHydration(jussi)

    await expect(
      jussi.getByText(
        "You can't record anything for this flat. An owner can give you recording rights.",
      ),
    ).toBeVisible()
    await expect(jussi.getByRole('link', { name: 'New entry' })).toHaveCount(0)
  })
})
