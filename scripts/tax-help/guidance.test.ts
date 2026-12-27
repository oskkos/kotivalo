import { describe, expect, test } from 'vitest'
import type {
  CatalogueSection,
  GuidanceDocument,
} from '../../src/features/tax-help/guidance/catalogue.ts'
import {
  buildGuidance,
  guidanceChanges,
  pageSections,
  splitSentences,
  type Page,
} from './guidance.ts'
import { runTaxGuidance, type TaxGuidanceDeps } from './run.ts'

const DOCUMENTS: GuidanceDocument[] = [
  {
    id: 'rental-income',
    name: 'Vuokratulojen verotus',
    url: 'https://example.test/a/',
  },
  {
    id: 'form-7h',
    name: '7H-lomakkeen täyttöohje',
    url: 'https://example.test/b/',
  },
  { id: 'below-market', name: 'Alihintaan', url: 'https://example.test/c/' },
]

const CATALOGUE: CatalogueSection[] = [
  {
    id: 'K14',
    document: 'rental-income',
    heading: '3.5 Kalusteet ja kodinkoneet',
    description: 'kalusteet',
  },
  {
    id: 'K48',
    document: 'form-7h',
    heading: 'Onko vuokralaisia useita?',
    description: '7H',
  },
]

function page(sections: [heading: string, body: string, anchor?: string][]) {
  const headings = sections
    .map(
      ([heading, body, anchor]) =>
        `<h2${anchor === undefined ? '' : ` id="${anchor}"`}>${heading}</h2>\n<div class="x"><p>${body}</p></div>`,
    )
    .join('\n')
  return `<html><body><nav>Valikko</nav><main><h1 id="main-title">Otsikko</h1>${headings}</main></body></html>`
}

const RENTAL = page([
  [
    '3.5 Kalusteet ja kodinkoneet',
    'Kalusteiden hankintameno on vähennyskelpoinen. Kertavähennys on enintään 1&nbsp;200 euroa.',
    '3.5-kalusteet',
  ],
  ['3.6 Muuta', 'Jotain muuta tässä.', '3.6-muuta'],
])
const SEVEN_H = page([
  [
    'Onko vuokralaisia useita?',
    'Kirjoita &quot;useita&quot; vuokralaisen kohdalle. Jätä tunnus tyhjäksi.',
  ],
])

function pages(overrides: Partial<Record<string, Page>> = {}) {
  return {
    'rental-income': { html: RENTAL },
    'form-7h': { html: SEVEN_H },
    'below-market': { html: page([['Muu', 'Ei käytössä.']]) },
    ...overrides,
  } as Parameters<typeof buildGuidance>[0]
}

const build = (input = pages()) =>
  buildGuidance(input, '2026-12-26', CATALOGUE, DOCUMENTS)

describe('Keeping the guidance up to date', () => {
  test('A changed section fails the check', () => {
    const saved = build().guidance
    const fresh = build(
      pages({
        'rental-income': {
          html: RENTAL.replace('1&nbsp;200 euroa', '1&nbsp;500 euroa'),
        },
      }),
    ).guidance
    expect(guidanceChanges(saved, fresh, CATALOGUE)).toEqual([
      'K14 "3.5 Kalusteet ja kodinkoneet" has changed',
    ])
  })

  test('Unchanged guidance passes', () => {
    const saved = build().guidance
    const reformatted = RENTAL.replace(/<p>/g, '<p>\n   ')
      .replace(/<\/p>/g, '\n</p>')
      .replace('<div class="x">', '<div   class="y" data-a="b">')
    const fresh = build(pages({ 'rental-income': { html: reformatted } }))
    expect(fresh.problems).toEqual([])
    expect(guidanceChanges(saved, fresh.guidance, CATALOGUE)).toEqual([])
  })

  test("A page that can't be read fails the check", () => {
    const missing = build(
      pages({ 'form-7h': { error: '404 from https://example.test/b/' } }),
    )
    expect(missing.problems).toEqual([
      'The page "7H-lomakkeen täyttöohje" can\'t be read: 404 from https://example.test/b/',
    ])
    const empty = build(
      pages({
        'rental-income': { html: '<html><main>Ei mitään</main></html>' },
      }),
    )
    expect(empty.problems).toEqual([
      'The page "Vuokratulojen verotus" has no sections',
    ])
    const gone = build(
      pages({
        'rental-income': { html: page([['3.6 Muuta', 'Jotain muuta.']]) },
      }),
    )
    expect(gone.problems).toEqual([
      'The section K14 "3.5 Kalusteet ja kodinkoneet" is gone from the page "Vuokratulojen verotus"',
    ])
  })
})

describe('Reading a page', () => {
  test("the page's own furniture isn't guidance", () => {
    const withFurniture = (date: string, official: string) =>
      build(
        pages({
          'rental-income': {
            html: page([
              [
                '3.5 Kalusteet ja kodinkoneet',
                `Poisto on 25 prosenttia.</p><section class="example"><p class="sr-only">Huomio osio alkaa</p><p><strong>Esimerkki 6:</strong> Antti osti lieden.</p><p class="sr-only">Huomio osio päättyy</p></section><p>Kysy johtava veroasiantuntija Maija Mallilta.</p><p>johtava veroasiantuntija ${official}</p><p>veroasiantuntija Matti Malli&nbsp;&nbsp;</p><div class="tag-links"> <p class="tag-links__heading">Avainsanat:</p> <ul><li><a href="/haku/">Vuokratulot</a></li></ul> </div><div class="page-modified"> Sivu on viimeksi päivitetty ${date} </div><p>`,
              ],
            ]),
          },
        }),
      ).guidance
    const saved = withFurniture('14.1.2026', 'Maija Malli')
    expect(saved.sections.K14?.sentences).toEqual([
      'Poisto on 25 prosenttia.',
      'Esimerkki 6: Antti osti lieden.',
      'Kysy johtava veroasiantuntija Maija Mallilta.',
    ])
    // A new date or another official is no change in the guidance.
    const fresh = withFurniture('2.2.2027', 'Liisa Virtanen-Malli')
    expect(guidanceChanges(saved, fresh, CATALOGUE)).toEqual([])
  })

  test("a section has the page's anchor in its address and decoded text", () => {
    const { guidance, problems } = build()
    expect(problems).toEqual([])
    expect(guidance.sections.K14).toEqual({
      document: 'rental-income',
      heading: '3.5 Kalusteet ja kodinkoneet',
      url: 'https://example.test/a/#3.5-kalusteet',
      sentences: [
        'Kalusteiden hankintameno on vähennyskelpoinen.',
        'Kertavähennys on enintään 1 200 euroa.',
      ],
    })
    expect(guidance.sections.K48?.url).toBe('https://example.test/b/')
    expect(guidance.sections.K48?.sentences[0]).toBe(
      'Kirjoita "useita" vuokralaisen kohdalle.',
    )
  })

  test('only the first sentences of a section are kept when the catalogue says so', () => {
    const entry = CATALOGUE[0]
    const limited = buildGuidance(
      pages(),
      '2026-12-26',
      [{ ...entry, firstSentences: 1 }],
      DOCUMENTS,
    )
    expect(limited.guidance.sections.K14?.sentences).toHaveLength(1)
  })

  test('a heading the page’s menu repeats is read from its first place', () => {
    const twice = page([
      ['3.5 Kalusteet ja kodinkoneet', 'Yksi.'],
      ['3.5 Kalusteet ja kodinkoneet', 'Valikko.'],
    ])
    const built = buildGuidance(
      pages({ 'rental-income': { html: twice } }),
      '2026-12-26',
      [{ ...CATALOGUE[0], firstHeading: true }],
      DOCUMENTS,
    )
    expect(built.problems).toEqual([])
    expect(built.guidance.sections.K14?.sentences).toEqual(['Yksi.'])
  })

  test('a heading twice on a page is a problem, not a guess', () => {
    const twice = page([
      ['3.5 Kalusteet ja kodinkoneet', 'Yksi.'],
      ['3.5 Kalusteet ja kodinkoneet', 'Kaksi.'],
    ])
    expect(build(pages({ 'rental-income': { html: twice } })).problems).toEqual(
      [
        'The section K14 "3.5 Kalusteet ja kodinkoneet" is twice on the page "Vuokratulojen verotus"',
      ],
    )
  })

  test('sections are cut at the headings and banners are skipped', () => {
    const html =
      '<main><h2 class="banner-block__heading">Mainos</h2><p>x</p><h2>A</h2><p>a1</p><h3>B</h3><p>b1</p></main>'
    expect(
      pageSections(html).map(({ heading, text }) => [heading, text]),
    ).toEqual([
      ['A', 'a1'],
      ['B', 'b1'],
    ])
  })

  test('sentences are split at a stop before a capital letter and at a line', () => {
    expect(splitSentences('Yksi lause. Toinen lause.\nKolmas')).toEqual([
      'Yksi lause.',
      'Toinen lause.',
      'Kolmas',
    ])
    expect(splitSentences('Se on 3.5. luvussa.')).toEqual([
      'Se on 3.5. luvussa.',
    ])
  })
})

describe('Comparing the saved guidance', () => {
  test('a section that is new or gone is named', () => {
    const saved = build().guidance
    const without = {
      ...saved,
      sections: { K14: saved.sections.K14 },
    }
    expect(guidanceChanges(without, saved, CATALOGUE)).toEqual([
      'K48 "Onko vuokralaisia useita?" is new',
    ])
    expect(guidanceChanges(saved, without, CATALOGUE)).toEqual([
      'K48 "Onko vuokralaisia useita?" is gone',
    ])
  })
})

describe('pnpm tax-guidance', () => {
  function deps(saved: ReturnType<typeof build>['guidance'] | undefined) {
    const lines: string[] = []
    const written: unknown[] = []
    const value: TaxGuidanceDeps = {
      fetchPage: () => Promise.resolve({ html: RENTAL }),
      readSaved: () => saved,
      writeSaved: (guidance) => written.push(guidance),
      today: '2027-01-02',
      log: (line) => lines.push(line),
    }
    return { value, lines, written }
  }

  test("--check fails on a page that can't be read and writes nothing", async () => {
    const { value, lines, written } = deps(build().guidance)
    value.fetchPage = () => Promise.resolve({ error: '503' })
    expect(await runTaxGuidance(true, value)).toBe(1)
    expect(lines.join('\n')).toContain("can't be read: 503")
    expect(written).toEqual([])
  })
})
