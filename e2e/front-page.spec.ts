import { expect, test } from '@playwright/test'

test.use({ locale: 'fi-FI' })

test.describe('The public pages for search engines', () => {
  test('The robots rules', async ({ request, baseURL: configured }) => {
    const baseURL = configured ?? ''
    const response = await request.get('/robots.txt')

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('text/plain')
    const lines = (await response.text()).split('\n')
    expect(lines).toContain('Allow: /')
    expect(lines).toContain('Disallow: /api/')
    expect(lines).toContain(`Sitemap: ${baseURL}/sitemap.xml`)
  })

  test('The sitemap', async ({ request, baseURL: configured }) => {
    const baseURL = configured ?? ''
    const response = await request.get('/sitemap.xml')

    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('xml')
    const locations = [
      ...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g),
    ].map((match) => match[1])
    expect(locations).toEqual([
      `${baseURL}/`,
      `${baseURL}/privacy`,
      `${baseURL}/terms`,
    ])
  })

  test('The sign-in page is not indexed', async ({ page }) => {
    await page.goto('/sign-in')

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex',
    )
  })

  test('The privacy notice can be indexed', async ({ page }) => {
    await page.goto('/privacy')

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow',
    )
    await expect(
      page.locator('meta[name="robots"][content="noindex"]'),
    ).toHaveCount(0)
  })
})
