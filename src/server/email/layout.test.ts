import { describe, expect, test } from 'vitest'
import { locales } from '#/paraglide/runtime.js'
import { m } from '#/paraglide/messages.js'
import { escapeHtml, renderEmail, type EmailContent } from './layout'

const content: EmailContent = {
  to: 'owner@example.com',
  locale: 'fi',
  appUrl: 'https://kotivalo.example',
  subject: 'Kirjaudu Kotivaloon',
  heading: 'Kirjaudu sisään',
  paragraphs: ['Linkki on voimassa 15 minuuttia.'],
  action: {
    label: 'Kirjaudu',
    url: 'https://kotivalo.example/auth?token=a&b=1',
  },
}

describe('Emails and the year summary PDF stay light', () => {
  // The email has no appearance: it is built from the light tokens whoever
  // it is sent to, because email clients handle dark mode in their own way.
  test('A sign-in code email to a user with the dark appearance', () => {
    const { html } = renderEmail({
      ...content,
      paragraphs: ['Koodisi on:', { code: '123456' }],
    })
    expect(html).toContain('background:#FFF7EA;color:#2B1B3D')
    expect(html).toContain('background:#FFFFFF')
    expect(html).not.toContain('#1A1024')
  })
})

describe('renderEmail', () => {
  test('starts with the logo and the tagline', () => {
    const { html, text } = renderEmail(content)
    expect(html).toContain(
      '<img src="https://kotivalo.example/email/logo.png" alt="Kotivalo" width="123" height="32"',
    )
    expect(html.indexOf('Valoa vuokranantajan arkeen')).toBeLessThan(
      html.indexOf('<h1'),
    )
    expect(text.startsWith('Kotivalo – Valoa vuokranantajan arkeen\n\n')).toBe(
      true,
    )
  })

  test('refuses an app address that is not http(s)', () => {
    expect(() =>
      renderEmail({ ...content, appUrl: 'javascript:alert(1)' }),
    ).toThrow()
  })

  test('writes the plain-text body with the link', () => {
    const { text } = renderEmail(content)
    expect(text).toContain('Kirjaudu sisään')
    expect(text).toContain('Linkki on voimassa 15 minuuttia.')
    expect(text).toContain(
      'Kirjaudu: https://kotivalo.example/auth?token=a&b=1',
    )
  })

  test('writes the HTML in the recipient language', () => {
    const { html } = renderEmail(content)
    expect(html).toContain('<html lang="fi">')
    expect(html).toContain(
      'href="https://kotivalo.example/auth?token=a&amp;b=1"',
    )
  })

  test.each([
    ['fi', 'Jos painike ei toimi', 'Valoa vuokranantajan arkeen'],
    ['sv', 'Om knappen inte fungerar', 'Ljus i hyresvärdens vardag'],
    [
      'en',
      "If the button doesn't work",
      "Light for a landlord's everyday work",
    ],
  ] as const)(
    'uses the %s messages for the shared parts',
    (locale, fallback, tagline) => {
      const { html, text } = renderEmail({ ...content, locale })
      expect(html).toContain(escapeHtml(fallback))
      expect(text).toContain(tagline)
    },
  )

  test('escapes text in the HTML', () => {
    const { html } = renderEmail({
      ...content,
      heading: '<script>alert(1)</script>',
      paragraphs: ['"quoted" & <b>bold</b>'],
    })
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(html).toContain('&quot;quoted&quot; &amp; &lt;b&gt;bold&lt;/b&gt;')
  })

  test('renders without a button', () => {
    const { html, text } = renderEmail({ ...content, action: undefined })
    // Only the footer's links to the privacy notice and the terms remain.
    expect(html.match(/<a href="https/g)).toHaveLength(2)
    expect(html).not.toContain('display:inline-block')
    expect(text.match(/https:\/\//g)).toHaveLength(2)
  })

  test.each(['javascript:alert(1)', 'data:text/html,hi', 'not a url'])(
    'refuses the link %j',
    (url) => {
      expect(() =>
        renderEmail({ ...content, action: { label: 'x', url } }),
      ).toThrow()
    },
  )

  test('passes the subject, recipient and idempotency key through', () => {
    expect(
      renderEmail({ ...content, idempotencyKey: 'invite-1' }),
    ).toMatchObject({
      to: 'owner@example.com',
      subject: 'Kirjaudu Kotivaloon',
      idempotencyKey: 'invite-1',
    })
  })
})

describe('renderEmail codes', () => {
  const withCode: EmailContent = {
    to: 'owner@example.com',
    locale: 'fi',
    appUrl: 'https://kotivalo.example',
    subject: '482913 on Kotivalo-kirjautumiskoodisi',
    heading: 'Kirjautumiskoodisi',
    paragraphs: ['Syötä tämä koodi:', { code: '482913' }, 'Voimassa 10 min.'],
  }

  test('puts the code on its own line in the text, between the paragraphs', () => {
    expect(renderEmail(withCode).text).toContain(
      'Syötä tämä koodi:\n\n482913\n\nVoimassa 10 min.',
    )
  })

  test('shows the code large in the HTML', () => {
    const { html } = renderEmail(withCode)
    expect(html).toMatch(/font-size:40px[^>]*>482913<\/p>/)
  })

  test('escapes the code', () => {
    const { html } = renderEmail({
      ...withCode,
      paragraphs: [{ code: '<b>1</b>' }],
    })
    expect(html).toContain('&lt;b&gt;1&lt;/b&gt;')
    expect(html).not.toContain('<b>1</b>')
  })
})

describe('The support address in every email', () => {
  test('The support address in the HTML is a link', () => {
    const { html } = renderEmail({ ...content, locale: 'en' })
    expect(html).toContain(
      '<a href="mailto:support@kotivalo.app" style="color:#',
    )
    expect(html).toContain('>support@kotivalo.app</a>')
    expect(html.indexOf('mailto:')).toBeGreaterThan(html.indexOf('</h1>'))
  })

  test('escapes the support line like the rest of the content', () => {
    const { html } = renderEmail(content)
    expect(html).toContain('Kysyttävää? Kirjoita meille: <a href=')
  })

  test.each([
    ['fi', 'Kysyttävää? Kirjoita meille: tuki@kotivalo.app'],
    ['sv', 'Frågor? Skriv till oss: support@kotivalo.app'],
    ['en', 'Questions? Write to us: support@kotivalo.app'],
  ] as const)(
    'ends the %s plain text with the support line',
    (locale, line) => {
      const { text } = renderEmail({ ...content, locale })
      expect(text.endsWith(`\n\n${line}`)).toBe(true)
    },
  )

  test.each(locales)('email_support holds {address} once in %s', (locale) => {
    const line = m.email_support({ address: '{address}' }, { locale })
    expect(line.split('{address}')).toHaveLength(2)
  })

  test('The footer links to the privacy notice and the terms', () => {
    const { html, text } = renderEmail({
      ...content,
      locale: 'fi',
      appUrl: 'https://kotivalo.app',
    })

    expect(html).toContain('href="https://kotivalo.app/privacy"')
    expect(html).toContain('>Tietosuojaseloste</a>')
    expect(html).toContain('href="https://kotivalo.app/terms"')
    expect(html).toContain('>Käyttöehdot</a>')
    expect(text).toContain('Tietosuojaseloste: https://kotivalo.app/privacy')
    expect(text).toContain('Käyttöehdot: https://kotivalo.app/terms')
    // The support line stays last.
    expect(text.endsWith('tuki@kotivalo.app')).toBe(true)
  })

  test('sets no Reply-To', () => {
    expect(renderEmail(content)).not.toHaveProperty('replyTo')
  })
})

describe('renderEmail sections', () => {
  const sections = [
    {
      heading: 'Kuusikuja 3 <B> 12',
      items: [
        {
          text: 'Vuokra "tammikuu" & muut',
          link: {
            label: 'Avaa kuukausi',
            url: 'https://kotivalo.example/p?a=1&b=2',
          },
        },
        { text: 'Ei linkkiä' },
      ],
    },
  ]

  test('writes each section as a heading and a list, in the text and the HTML', () => {
    const { html, text } = renderEmail({ ...content, sections })

    expect(text).toContain(
      'Kuusikuja 3 <B> 12\n- Vuokra "tammikuu" & muut\n  Avaa kuukausi: https://kotivalo.example/p?a=1&b=2\n- Ei linkkiä',
    )
    expect(html).toContain('<h2')
    expect(html).toContain('<li')
    expect(html.indexOf('<h2')).toBeGreaterThan(html.indexOf('<h1'))
  })

  test('escapes the headings, the lines and the links', () => {
    const { html } = renderEmail({ ...content, sections })

    expect(html).toContain('Kuusikuja 3 &lt;B&gt; 12')
    expect(html).toContain('Vuokra &quot;tammikuu&quot; &amp; muut')
    expect(html).toContain('href="https://kotivalo.example/p?a=1&amp;b=2"')
    expect(html).not.toContain('<B>')
  })

  test('shows a line without a link as plain text', () => {
    const { html } = renderEmail({
      ...content,
      sections: [{ heading: 'Koti', items: [{ text: 'Ei linkkiä' }] }],
    })

    expect(html).toContain('<li style="margin:0 0 12px">Ei linkkiä</li>')
  })

  test.each(['javascript:alert(1)', 'data:text/html,hi', 'not a url'])(
    'refuses a link that is not http(s): %s',
    (url) => {
      expect(() =>
        renderEmail({
          ...content,
          sections: [
            {
              heading: 'Koti',
              items: [{ text: 'x', link: { label: 'y', url } }],
            },
          ],
        }),
      ).toThrow()
    },
  )

  test('renders without sections as before', () => {
    expect(renderEmail(content).html).not.toContain('<h2')
  })
})
