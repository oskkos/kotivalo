import { describe, expect, test } from 'vitest'
import { legalDocument } from '#/features/privacy/content'
import { SELLER, type Seller } from '#/lib/seller'
import { supportAddress } from '#/lib/support'
import { orderConfirmationEmail } from './order-email'

describe('The order confirmation', () => {
  test.each([
    ['fi', '49,00 €', '10.1.2027', '10.1.2028', '24.1.2027'],
    ['sv', '49,00 €', '10.1.2027', '10.1.2028', '24.1.2027'],
    ['en', '€49.00', '10/01/2027', '10/01/2028', '24/01/2027'],
  ] as const)(
    'In %s it has the price, the dates, the seller and the terms',
    (locale, price, started, renews, lastDay) => {
      const email = orderConfirmationEmail({
        to: 'annika@example.com',
        locale,
        appUrl: 'https://kotivalo.example',
        subscriptionId: 'sub_1',
        interval: 'year',
        amount: 4900,
        startedAt: new Date('2027-01-10T12:00:00Z'),
        renewsAt: new Date('2028-01-10T12:00:00Z'),
        seller: complete,
      })

      const text = email.text.replaceAll('\u00a0', ' ')
      for (const part of [
        price,
        started,
        renews,
        lastDay,
        SELLER.name,
        SELLER.businessId,
        'www.kuluttajariita.fi',
        supportAddress(locale),
        'https://kotivalo.example/account',
        'https://kotivalo.example/terms',
      ]) {
        expect(text).toContain(part)
      }
      expect(email.idempotencyKey).toBe('plus-order-sub_1')
    },
  )
})

const complete = {
  ...SELLER,
  address: 'Esimerkkikatu 1, 00100 Helsinki',
  phone: '+358 40 000 0000',
}

/** A year bought on 10.2.2027, as text with ordinary spaces. */
function confirmation(locale: 'fi' | 'sv' | 'en', seller: Seller) {
  return orderConfirmationEmail({
    to: 'annika@example.com',
    locale,
    appUrl: 'https://kotivalo.example',
    subscriptionId: 'sub_1',
    interval: 'year',
    amount: 4900,
    startedAt: new Date('2027-02-10T12:00:00Z'),
    renewsAt: new Date('2028-02-10T12:00:00Z'),
    seller,
  }).text.replaceAll('\u00a0', ' ')
}

describe('The order confirmation email', () => {
  test('The confirmation has what the law asks for', () => {
    const text = confirmation('fi', complete)

    for (const part of [
      'Oskari Kosonen, Y-tunnus 3675431-4',
      'Osoite: Esimerkkikatu 1, 00100 Helsinki',
      'Puhelin: +358 40 000 0000',
      'tuki@kotivalo.app',
      '24.2.2027',
      'www.kuluttajariita.fi',
      'Kotivalo Plussaan kuuluu\n- Ei asuntorajaa:',
      'Päivässä luetaan enintään 20 sivua.',
      'Peruuttamislomake\n',
      'Vastaanottaja: Oskari Kosonen, Esimerkkikatu 1, 00100 Helsinki, tuki@kotivalo.app',
      'suorittamista (*): Kotivalo Plus',
      'Tilauspäivä (*)/Vastaanottopäivä (*): 10.2.2027',
    ]) {
      expect(text).toContain(part)
    }
  })

  test('No promise of an unchanging price', () => {
    const text = confirmation('fi', complete)

    expect(text).toContain(
      'Jos hinta muuttuu, kerromme siitä sähköpostilla vähintään kuukautta etukäteen.',
    )
    expect(text).not.toContain('samaan hintaan')
  })

  test('The confirmation has the terms of sale as text', () => {
    for (const locale of ['fi', 'sv', 'en'] as const) {
      const text = confirmation(locale, complete)
      const sections = legalDocument('terms', locale).sections.filter(
        ({ id }) => id !== undefined,
      )

      expect(sections).toHaveLength(2)
      for (const { heading, blocks } of sections) {
        expect(text).toContain(heading)
        const parts = blocks.flatMap((block) => {
          switch (block.kind) {
            case 'paragraph':
              return block.parts
            case 'list':
              return block.items.flat()
            case 'withdrawal-form':
              return []
          }
        })
        for (const part of parts) {
          const words =
            typeof part === 'string' ? part : 'text' in part ? part.text : ''
          expect(text).toContain(words.replaceAll('\u00a0', ' ').trim())
        }
      }
      expect(text).toContain('https://kotivalo.example/account')
      expect(text).toContain(
        `3675431-4, ${complete.address}, ${complete.phone}, ${supportAddress(locale)}`,
      )
    }
  })

  test('The confirmation has one withdrawal form', () => {
    const text = confirmation('fi', complete)

    expect(text.match(/^Peruuttamislomake$/gm)).toHaveLength(1)
    expect(text.match(/Tilauspäivä \(\*\)/g)).toHaveLength(1)
    expect(text).toContain('Tilauspäivä (*)/Vastaanottopäivä (*): 10.2.2027')
  })

  test.each([
    ['sv', 'Adress:', 'Telefon:', 'Ångerblankett', '10.2.2027'],
    ['en', 'Address:', 'Phone:', 'Withdrawal form', '10/02/2027'],
  ] as const)(
    'in %s it has the seller and the form',
    (locale, address, phone, form, ordered) => {
      const text = confirmation(locale, complete)

      expect(text).toContain(`${address} ${complete.address}`)
      expect(text).toContain(`${phone} ${complete.phone}`)
      expect(text).toContain(form)
      expect(text).toContain(`: ${ordered}`)
    },
  )
})

describe("The seller's details", () => {
  test('A missing phone number leaves no gap', () => {
    for (const [locale, label] of [
      ['fi', 'Puhelin'],
      ['sv', 'Telefon:'],
      ['en', 'Phone'],
    ] as const) {
      const text = confirmation(locale, { ...complete, phone: null })

      expect(text).not.toContain(label)
      expect(text).toContain(complete.address)
      expect(text).not.toMatch(/^- *$/m)
    }
  })
})
