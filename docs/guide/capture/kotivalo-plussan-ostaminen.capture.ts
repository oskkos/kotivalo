// Kotivalo Plussan ostaminen: a free account of its own buys Plus on the fake
// payment provider. The purchase page is shown down to its prices, because the
// guide names no amount; the fake provider's pages are never shown.
import { expect, test } from '@playwright/test'
import { answerPayment } from '../../../e2e/support/payments'
import {
  signIn,
  uniqueEmail,
  waitForHydration,
} from '../../../e2e/support/sign-in'
import { shot } from './shot'
import { signedOut, toLanguage, ui } from './ui'

// A fresh account, not Annika's demo state.
test.use({ storageState: signedOut })

test('Buying Kotivalo Plus', async ({ page }) => {
  await signIn(page, uniqueEmail('ostaja'), 'Annika Kotivalo')
  await toLanguage(page)

  await page.goto('/plus')
  await waitForHydration(page)
  await expect(page.getByRole('button', { name: ui('plus_buy') })).toBeVisible()
  const screen = page.viewportSize()
  const price = await page
    .getByText(ui('plus_price_label'), { exact: true })
    .boundingBox()
  if (!screen || !price) {
    throw new Error('The prices are not on the purchase page')
  }
  await page.setViewportSize({ ...screen, height: Math.floor(price.y) - 8 })
  await shot(page, 'plus-purchase')
  await page.setViewportSize(screen)

  await page.getByRole('checkbox', { name: ui('plus_purchase_accept') }).check()
  await page.getByRole('button', { name: ui('plus_buy') }).click()
  await answerPayment(page, 'pay')
  await expect(page).toHaveURL(/\/plus\/ready$/)
  await expect(
    page.getByRole('heading', { name: ui('plus_ready_title') }),
  ).toBeVisible()
  await shot(page, 'plus-ready')
})
