import { describe, expect, test } from 'vitest'
import { parse } from 'yaml'
import { proseOf, type AvoidBank, type GuideLanguage } from './avoided.ts'
import {
  checkGuide,
  plusLinksIn,
  plusMarksIn,
  type GuideInput,
  type GuidePage,
} from './check.ts'
import { requirementHash } from './hash.ts'
import {
  applyDelta,
  parseDelta,
  parseSpec,
  type Requirement,
} from '../traceability/spec.ts'

const SPEC = `## Requirements
### Requirement: Sign in with an emailed code
The user SHALL sign in with a code.

#### Scenario: The code step
- **WHEN** the user asks for a code
- **THEN** it is emailed
`

const requirements = (markdown: string, capability = 'authentication') =>
  parseSpec(markdown, capability)

const hashOf = (r: Requirement) => requirementHash(r.block)

const page = (
  cited: Requirement[],
  hashes: string[] = cited.map(hashOf),
  shots: string[] = [],
  uiKeys: string[] = [],
): GuidePage => ({
  page: 'kirjautuminen.mdx',
  requirements: cited.map((r, i) => ({
    spec: r.capability,
    name: r.name,
    hash: hashes[i],
  })),
  shots,
  uiKeys,
})

const input = (over: Partial<GuideInput>): GuideInput => ({
  main: [],
  withChanges: over.main ?? [],
  pages: [],
  exclusions: [],
  savedShots: [],
  messages: {},
  ...over,
})

const kinds = (i: GuideInput) => checkGuide(i).problems.map((p) => p.kind)

describe('Guide pages cite their requirements', () => {
  const main = requirements(SPEC)

  test('A citation an active change makes obsolete', () => {
    const modified = requirements(
      SPEC.replace('it is emailed', 'it is emailed at once'),
    )
    const whenModified = checkGuide(
      input({ main, withChanges: modified, pages: [page(main)] }),
    )
    expect(whenModified.problems).toEqual([])
    expect(whenModified.pending.map((p) => [p.kind, p.page])).toEqual([
      ['stale', 'kirjautuminen.mdx'],
    ])
    expect(whenModified.pending[0]?.message).toContain(hashOf(modified[0]))

    const whenRemoved = checkGuide(
      input({ main, withChanges: [], pages: [page(main)] }),
    )
    expect(whenRemoved.problems).toEqual([])
    expect(whenRemoved.pending.map((p) => p.message)).toEqual([
      expect.stringContaining('removes or renames'),
    ])
  })

  test('A stale citation names the hash to cite', () => {
    const modified = requirements(
      SPEC.replace('it is emailed', 'it is emailed at once'),
    )
    const report = checkGuide(
      input({
        main,
        withChanges: modified,
        pages: [page(main, ['000000000000'])],
      }),
    )
    expect(report.problems[0]?.message).toContain(hashOf(modified[0]))
  })

  test('A page with current hashes', () => {
    expect(kinds(input({ main, pages: [page(main)] }))).toEqual([])
  })

  test('A changed requirement', () => {
    const reworded = requirements(
      SPEC.replace('it is emailed', 'it is sent by email'),
    )
    const report = checkGuide(input({ main: reworded, pages: [page(main)] }))
    expect(report.problems.map((p) => [p.kind, p.page])).toEqual([
      ['stale', 'kirjautuminen.mdx'],
    ])
  })

  test('Whitespace alone is not a change', () => {
    const rewrapped = requirements(
      SPEC.replace('SHALL sign in', 'SHALL\n  sign   in').replace(
        '- **WHEN** the user',
        '- **WHEN**   the\n user',
      ),
    )
    expect(hashOf(rewrapped[0])).toBe(hashOf(main[0]))
    expect(kinds(input({ main: rewrapped, pages: [page(main)] }))).toEqual([])
  })

  test('A renamed requirement', () => {
    const old = { ...main[0], name: 'Sign in' }
    expect(
      kinds(input({ main, pages: [page([old], [hashOf(main[0])])] })),
    ).toEqual(['unknown', 'uncovered'])
  })

  test('A hash from an active change', () => {
    const modified = requirements(
      SPEC.replace('it is emailed', 'it is emailed at once'),
    )
    expect(
      kinds(
        input({
          main,
          withChanges: modified,
          pages: [page(modified)],
        }),
      ),
    ).toEqual([])
  })

  test('A hash is 12 hex digits', () => {
    expect(hashOf(main[0])).toMatch(/^[0-9a-f]{12}$/)
  })

  test('A hash read as a number', () => {
    const { requirements: cited } = parse(
      `requirements:\n  - spec: authentication\n    name: '${main[0].name}'\n    hash: 123456789012\n`,
    ) as { requirements: GuidePage['requirements'] }
    const report = checkGuide(
      input({
        main,
        pages: [
          {
            page: 'kirjautuminen.mdx',
            requirements: cited,
            shots: [],
            uiKeys: [],
          },
        ],
      }),
    )
    expect(report.problems.map((p) => [p.kind, p.page])).toEqual([
      ['bad_hash', 'kirjautuminen.mdx'],
    ])
  })

  test('A screenshot that no capture script saves', () => {
    const shown = page(main, undefined, ['flat-list', 'flat-form'])
    const report = checkGuide(
      input({ main, pages: [shown], savedShots: ['flat-list'] }),
    )
    expect(report.problems.map((p) => [p.kind, p.name])).toEqual([
      ['missing_shot', 'flat-form'],
    ])
  })

  test('A stale translation', () => {
    const main = requirements(SPEC)
    const reworded = requirements(
      SPEC.replace('it is emailed', 'it is emailed at once'),
    )
    const inLanguage = (path: string, hash: string): GuidePage => ({
      ...page(main, [hash]),
      page: path,
      language: path.startsWith('sv/') ? 'sv' : 'en',
    })
    const report = checkGuide(
      input({
        main: reworded,
        pages: [
          { ...page(main, [hashOf(reworded[0])]), page: 'aloitus.mdx' },
          inLanguage('en/aloitus.mdx', hashOf(reworded[0])),
          inLanguage('sv/aloitus.mdx', hashOf(main[0])),
        ],
      }),
    )
    expect(report.problems.map((p) => [p.kind, p.page])).toEqual([
      ['stale', 'sv/aloitus.mdx'],
    ])
  })
})

describe('User-facing requirements covered by the guide', () => {
  const main = requirements(
    `${SPEC}
### Requirement: Limiting code requests
Requests SHALL be limited.

#### Scenario: Too many
- **WHEN** many
- **THEN** refused
`,
  )
  const [signIn, limit] = main
  const left = (r: Requirement, reason = 'A limit.') => ({
    spec: r.capability,
    name: r.name,
    reason,
  })

  test('An uncovered requirement', () => {
    const report = checkGuide(input({ main, pages: [page([signIn])] }))
    expect(report.problems.map((p) => [p.kind, p.name])).toEqual([
      ['uncovered', 'Limiting code requests'],
    ])
  })

  test('A requirement left out with a reason', () => {
    expect(
      kinds(
        input({ main, pages: [page([signIn])], exclusions: [left(limit)] }),
      ),
    ).toEqual([])
  })

  test('A left-out requirement without a reason', () => {
    expect(
      kinds(
        input({
          main,
          pages: [page([signIn])],
          exclusions: [left(limit, '  ')],
        }),
      ),
    ).toEqual(['no_reason'])
  })

  test('A left-out requirement without a reason key', () => {
    const noKey = { spec: limit.capability, name: limit.name } as {
      spec: string
      name: string
      reason: string
    }
    expect(
      kinds(input({ main, pages: [page([signIn])], exclusions: [noKey] })),
    ).toEqual(['no_reason'])
  })

  test('A left-out requirement that no longer exists', () => {
    const gone = { spec: 'authentication', name: 'Gone', reason: 'A limit.' }
    expect(
      kinds(
        input({
          main,
          pages: [page([signIn, limit])],
          exclusions: [gone],
        }),
      ),
    ).toEqual(['unknown'])
  })

  test('Cited and left out', () => {
    expect(
      kinds(
        input({
          main,
          pages: [page(main)],
          exclusions: [left(limit)],
        }),
      ),
    ).toEqual(['contradiction'])
  })

  test('A requirement added by an active change', () => {
    const added = requirements(
      `### Requirement: Statistics of the year
It SHALL show statistics.

#### Scenario: Shown
- **WHEN** opened
- **THEN** shown
`,
    )
    const report = checkGuide(
      input({
        main,
        withChanges: [...main, ...added],
        pages: [page([signIn, limit])],
      }),
    )
    expect(report.problems).toEqual([])
    expect(report.pending.map((p) => p.name)).toEqual([
      'Statistics of the year',
    ])
  })

  test('A requirement renamed by an active change', () => {
    const renamed = applyDelta(
      main,
      parseDelta(
        `## RENAMED Requirements
- FROM: \`### Requirement: Limiting code requests\`
- TO: \`### Requirement: Limiting sign-in codes\`
`,
        'authentication',
      ),
    )
    const cites = page(renamed)
    expect(
      kinds(input({ main, withChanges: renamed, pages: [cites] })),
    ).toEqual([])
    // After the archive, the main spec has the change's text.
    const archived = requirements(
      main[0].block +
        '\n\n' +
        limit.block.replace('Limiting code requests', 'Limiting sign-in codes'),
    )
    expect(kinds(input({ main: archived, pages: [cites] }))).toEqual([])
  })

  test('A requirement removed by an active change', () => {
    const removed = applyDelta(
      main,
      parseDelta(
        `## REMOVED Requirements
### Requirement: Limiting code requests
**Reason**: gone
`,
        'authentication',
      ),
    )
    const report = checkGuide(
      input({ main, withChanges: removed, pages: [page([signIn])] }),
    )
    expect(report.problems).toEqual([])
    expect(report.pending).toEqual([])
  })
})

describe('UI names in the guide come from the messages', () => {
  test('An unknown key in the drift check', () => {
    const report = checkGuide(
      input({
        pages: [page([], [], [], ['account_title', 'account_titel', 'year'])],
        messages: { fi: { account_title: 'Tili', year: 'Vuosi {year}' } },
      }),
    )
    expect(report.problems.map((p) => [p.kind, p.name])).toEqual([
      ['ui_name', 'account_titel'],
      ['ui_name', 'year'],
    ])
    expect(report.problems[0]?.message).toContain('kirjautuminen.mdx')
  })
})

describe('Avoided words in the guide', () => {
  const bank: AvoidBank = {
    deposit: {
      fi: { term: 'vakuus' },
      sv: { term: 'hyresgaranti', avoid: ['deposition\\p{L}*'] },
    },
    property: {
      en: { term: 'flat', avoid: ['apartments?(?! numbers?)'] },
    },
  }
  const prosePage = (
    path: string,
    language: GuideLanguage,
    prose: string,
  ): GuidePage => ({ ...page([]), page: path, language, prose })

  test('An avoided Swedish word', () => {
    const report = checkGuide(
      input({
        terms: bank,
        pages: [
          prosePage('vakuus.mdx', 'fi', ''),
          prosePage('sv/vakuus.mdx', 'sv', 'Du får tillbaka depositionen.'),
        ],
      }),
    )
    expect(report.problems).toHaveLength(1)
    expect(report.problems[0]).toMatchObject({
      kind: 'avoided_word',
      page: 'sv/vakuus.mdx',
      name: 'depositionen',
    })
    expect(report.problems[0]?.message).toContain('hyresgaranti')
  })

  test('An avoided word in another language', () => {
    expect(
      kinds(
        input({
          terms: bank,
          pages: [prosePage('vakuus.mdx', 'fi', 'Tämä on depositionen.')],
        }),
      ),
    ).toEqual([])
  })

  test('An avoided English word with its exception', () => {
    const ok = prosePage(
      'en/asunnot.mdx',
      'en',
      'The apartment number is shown.',
    )
    const finnish = prosePage('asunnot.mdx', 'fi', '')
    expect(kinds(input({ terms: bank, pages: [finnish, ok] }))).toEqual([])
    const bad = prosePage('en/asunnot.mdx', 'en', 'Add an apartment.')
    expect(kinds(input({ terms: bank, pages: [finnish, bad] }))).toEqual([
      'avoided_word',
    ])
  })

  test("An avoided word in a title or a screenshot's text", () => {
    const finnish = prosePage('vakuus.mdx', 'fi', '')
    for (const source of [
      `---\ntitle: Depositionen\nrequirements: []\n---\n\nHyresgaranti.`,
      `---\ntitle: Hyresgaranti\n---\n\n<Shot\n  id="deposit-reminder"\n  alt="Depositionen saknas"\n/>`,
    ]) {
      const report = checkGuide(
        input({
          terms: bank,
          pages: [finnish, prosePage('sv/vakuus.mdx', 'sv', proseOf(source))],
        }),
      )
      expect(report.problems.map((p) => [p.kind, p.page, p.name])).toEqual([
        ['avoided_word', 'sv/vakuus.mdx', 'Depositionen'],
      ])
    }
  })

  test('UI names, imports and the requirements list are not prose', () => {
    const source = `---\ntitle: Hyresgaranti\ndescription: 'Om hyresgarantin.'\nrequirements:\n  - name: 'depositionen'\n---\nimport Ui from 'depositionen'\n\n<Ui key="depositionen" />\nHyresgaranti.`
    const prose = proseOf(source)
    expect(prose).not.toContain('depositionen')
    expect(prose).toContain('Hyresgaranti')
    expect(prose).toContain('Om hyresgarantin.')
  })
})

describe('The guide in Swedish and English', () => {
  const DEPOSITS = `## Requirements
### Requirement: Recording a deposit return
The owner SHALL record the return.

#### Scenario: Returned in full
- **WHEN** the owner records it
- **THEN** it is saved

### Requirement: The deposit return reminder
The page SHALL remind.

#### Scenario: Shown
- **WHEN** the last day has passed
- **THEN** it is shown
`
  const main = requirements(DEPOSITS, 'deposits')
  const at = (
    path: string,
    language: GuideLanguage,
    cited: Requirement[] = main,
  ): GuidePage => ({ ...page(cited), page: path, language })
  const pairing = (pages: GuidePage[]) =>
    checkGuide(input({ main, pages, translations: ['sv', 'en'] })).problems

  test('A missing translation', () => {
    const problems = pairing([
      at('vakuus.mdx', 'fi'),
      at('sv/vakuus.mdx', 'sv'),
    ])
    expect(problems.map((p) => [p.kind, p.page])).toEqual([
      ['missing_translation', 'en/vakuus.mdx'],
    ])
  })

  test('A translation without a Finnish page', () => {
    const problems = pairing([at('en/statistics.mdx', 'en')])
    expect(problems.map((p) => [p.kind, p.page])).toEqual([
      ['no_finnish_page', 'en/statistics.mdx'],
    ])
  })

  test('A translation citing other requirements', () => {
    const problems = pairing([
      at('vakuus.mdx', 'fi'),
      at('sv/vakuus.mdx', 'sv', [main[1]]),
      at('en/vakuus.mdx', 'en'),
    ])
    expect(problems.map((p) => [p.kind, p.page, p.name])).toEqual([
      [
        'translation_requirements',
        'sv/vakuus.mdx',
        'Recording a deposit return',
      ],
    ])
    expect(problems[0]?.message).toContain("doesn't cite")
  })

  test('A translation citing a requirement its Finnish page lacks', () => {
    const problems = pairing([
      at('vakuus.mdx', 'fi', [main[1]]),
      at('sv/vakuus.mdx', 'sv'),
      at('en/vakuus.mdx', 'en', [main[1]]),
    ])
    expect(problems.map((p) => [p.page, p.name])).toEqual([
      ['sv/vakuus.mdx', 'Recording a deposit return'],
    ])
    expect(problems[0]?.message).toContain("which vakuus.mdx doesn't")
  })

  test('A complete set of pages', () => {
    expect(
      pairing([
        at('vakuus.mdx', 'fi'),
        at('sv/vakuus.mdx', 'sv'),
        at('en/vakuus.mdx', 'en'),
      ]),
    ).toEqual([])
  })
})

describe('Plus features are marked in the guide', () => {
  const reminders = requirements(
    `## Requirements
### Requirement: Turning email reminders on and off
The user SHALL turn reminders off.

#### Scenario: Turning reminders off
- **WHEN** the user turns them off
- **THEN** none are sent
`,
    'reminders',
  )
  const storage = requirements(
    `## Requirements
### Requirement: Storage quota by plan
Storage SHALL depend on the plan.

#### Scenario: Free storage
- **WHEN** the user has no Plus
- **THEN** the quota is 100 MB
`,
    'plus',
  )

  // A page of `source` in a folder, citing `cited`, as check-guide.ts reads it.
  const pageOf = (name: string, source: string, cited: Requirement[]) => ({
    ...page(cited),
    page: name,
    language: name.startsWith('sv/') ? ('sv' as const) : ('fi' as const),
    plusMarks: plusMarksIn(source),
    plusLinks: plusLinksIn(source),
  })
  const problemsOf = (pages: GuidePage[]) =>
    checkGuide(
      input({
        main: [...reminders, ...storage],
        pages,
      }),
    ).problems.filter((p) => p.kind.startsWith('plus_'))

  test('A reminders page without the mark', () => {
    const problems = problemsOf([
      pageOf(
        'sv/muistutukset.mdx',
        'Kotivalo Plus innehåller påminnelser.',
        reminders,
      ),
    ])

    expect(problems.map((p) => [p.kind, p.page])).toEqual([
      ['plus_mark_missing', 'sv/muistutukset.mdx'],
    ])
    expect(problems[0]?.message).toContain('<Plus />')
  })

  test('A marked page passes', () => {
    expect(
      problemsOf([
        pageOf(
          'muistutukset.mdx',
          '<Plus /> Kotivalo Plus sisältää muistutukset.',
          reminders,
        ),
      ]),
    ).toEqual([])
  })

  test('A Markdown link to the Plus page', () => {
    const source =
      'Tallennustila (katso [Kotivalo Plus ja ilmaisversio](/kotivalo-plus/)).'
    const problems = problemsOf([pageOf('dokumentit.mdx', source, [])])

    expect(problems.map((p) => [p.kind, p.page, p.name])).toEqual([
      ['plus_link', 'dokumentit.mdx', '/kotivalo-plus/'],
    ])
    expect(problems[0]?.message).toContain('use <Plus />')
    expect(
      plusLinksIn('[a](/sv/kotivalo-plus/) [b](/en/kotivalo-plus/)'),
    ).toEqual(['/sv/kotivalo-plus/', '/en/kotivalo-plus/'])
    // A page whose name only starts the same is another page.
    expect(
      plusLinksIn('[a](/kotivalo-plussan-ostaminen/) [b](/kotivalo-plus#x)'),
    ).toEqual(['/kotivalo-plus#x'])
    expect(plusLinksIn('[x](/muistutukset/)')).toEqual([])
  })

  test('The Plus page and the front page are exempt', () => {
    expect(
      problemsOf([
        pageOf('kotivalo-plus.mdx', 'Tallennustila.', storage),
        pageOf('sv/kotivalo-plus.mdx', 'Lagring.', storage),
        pageOf('index.mdx', '- [Plus](/kotivalo-plus/): rajat', []),
        pageOf('en/index.mdx', '- [Plus](/en/kotivalo-plus/): limits', []),
      ]),
    ).toEqual([])
  })
})
