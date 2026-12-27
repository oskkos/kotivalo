// The open demo's papers and receipts (openspec: public-demo): small HTML
// pages printed to PDF, each marked as an example. Everything is made up. The
// charge invoice says what the capture AI answers for one
// (`CHARGE_INVOICE_ANSWERS`), because that answer is the reading stored with
// it.
import type { Browser } from '@playwright/test'

const STYLE = `
  body { font: 15px/1.5 sans-serif; margin: 48px; color: #222; }
  .mark { border: 3px solid #a33; color: #a33; display: inline-block;
    font-weight: bold; font-size: 22px; padding: 4px 14px; }
  h1 { font-size: 22px; margin: 24px 0 4px; }
  table { border-collapse: collapse; width: 100%; margin: 20px 0; }
  td { border-bottom: 1px solid #ccc; padding: 8px 0; }
  td:last-child { text-align: right; white-space: nowrap; }
`

function page(body: string): string {
  return `<!doctype html><html lang="fi"><meta charset="utf-8"><style>${STYLE}</style><body><div class="mark">Esimerkki</div>${body}</body></html>`
}

const rows = (cells: [string, string][]) =>
  `<table>${cells.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`

export function lease(signed: string, start: string): string {
  return page(
    `<h1>Vuokrasopimus</h1><p>Koivukatu 8 A 14, 33100 Tampere</p>${rows([
      ['Vuokranantaja', 'Annika Kotivalo'],
      ['Vuokralainen', 'Aino Koski'],
      ['Vuokrasuhde alkaa', start],
      ['Kesto', 'Toistaiseksi voimassa'],
      ['Vuokra kuukaudessa', '890,00 €'],
      ['Eräpäivä', 'kuukauden 5. päivä'],
      ['Vakuus', '1 780,00 €'],
    ])}<p>Allekirjoitettu ${signed}.</p>`,
  )
}

export function chargeInvoice(): string {
  return page(
    `<h1>Vastikelasku 1/2027–12/2027</h1><p>As Oy Esimerkkikatu, huoneisto A 6<br>Päiväys 1.12.2026</p><p>Vastikkeet kuukaudessa 1.1.2027–31.12.2027</p>${rows(
      [
        ['Hoitovastike A 6', '228,00 €'],
        ['Pääomavastike 1', '93,10 €'],
        ['Vesimaksu, 2 henkilöä × 22,00 €', '44,00 €'],
        ['Tietoliikenne', '6,90 €'],
        ['Yhteensä kuukaudessa', '372,00 €'],
      ],
    )}`,
  )
}

export function receipt(
  seller: string,
  date: string,
  item: string,
  total: string,
): string {
  return page(
    `<h1>Kuitti</h1><p>${seller}<br>${date}</p>${rows([
      [item, total],
      ['Yhteensä', total],
    ])}`,
  )
}

/** The page as a PDF file, ready for a form's file field. */
export async function samplePdf(browser: Browser, name: string, html: string) {
  const tab = await browser.newPage()
  await tab.setContent(html)
  const buffer = await tab.pdf({ format: 'A5', printBackground: true })
  await tab.close()
  return { name, mimeType: 'application/pdf', buffer }
}
