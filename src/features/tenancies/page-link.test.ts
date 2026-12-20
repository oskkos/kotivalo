import { describe, expect, test } from 'vitest'
import { tenancyPageLink } from './page-link'

const t = (id: string, validFrom: string, validTo: string | null) => ({
  id,
  contractType: 'open_ended' as const,
  validFrom,
  validTo,
  termEnd: null,
  noticeGivenBy: null,
  noticeDate: null,
})

describe('tenancyPageLink', () => {
  const ended = t('a', '2025-01-01', '2026-12-31')
  const coming = t('b', '2027-01-01', null)

  test('leads to the Tenancy page for the current tenancy', () => {
    expect(tenancyPageLink('flat', coming, [ended], '2027-01-10')).toEqual({
      to: '/properties/$propertyId/tenancy',
      params: { propertyId: 'flat' },
    })
    expect(tenancyPageLink('flat', ended, [coming], '2026-12-20')).toEqual({
      to: '/properties/$propertyId/tenancy',
      params: { propertyId: 'flat' },
    })
  })

  test("leads to the tenancy's own page for another one", () => {
    expect(tenancyPageLink('flat', ended, [coming], '2027-01-10')).toEqual({
      to: '/properties/$propertyId/tenancy/$tenancyId',
      params: { propertyId: 'flat', tenancyId: 'a' },
    })
    expect(tenancyPageLink('flat', coming, [ended], '2026-06-01')).toEqual({
      to: '/properties/$propertyId/tenancy/$tenancyId',
      params: { propertyId: 'flat', tenancyId: 'b' },
    })
  })

  test('leads to the Tenancy page for the only tenancy of a vacant flat that has not started', () => {
    expect(tenancyPageLink('flat', coming, [], '2026-06-01').to).toBe(
      '/properties/$propertyId/tenancy',
    )
  })
})
