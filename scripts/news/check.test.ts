import { describe, expect, test } from 'vitest'
import { checkNews, type NewsInput, type Proposal } from './check'

const big = (text = 'Tallenna sopimuksen korotusehto.') => `## Why

Because.

## What's new

**Size:** big
**Entry:** x
**Title:** Ehdotus
**Text:** ${text}

## Capabilities
`

const section = (body: string) => `## What's new\n\n${body}\n`

function check(
  proposals: Proposal[],
  input: Partial<Omit<NewsInput, 'proposals'>> = {},
) {
  return checkNews({
    proposals,
    entries: [],
    messages: {},
    today: '2027-02-01',
    ...input,
  })
}

const active = (markdown: string): Proposal => ({ change: 'add-x', markdown })

const archived = (markdown: string, day = '2027-01-15'): Proposal => ({
  change: `${day}-add-x`,
  archivedOn: day,
  markdown,
})

const listed = {
  entries: [{ id: 'x', size: 'big' as const }],
  messages: {
    whats_new_x_title: 'Ehdotus',
    whats_new_x_text: 'Tallenna sopimuksen korotusehto.',
  },
}

describe('Every proposal says what is new', () => {
  test('A proposal without the section', () => {
    expect(check([active('## Why\n\nBecause.\n')]).problems).toEqual([
      "add-x: has no section `## What's new`",
    ])
  })

  test('Nothing to tell needs a reason', () => {
    expect(check([active(section('**Size:** none'))]).problems).toEqual([
      expect.stringContaining('without a reason'),
    ])
    expect(check([active(section('**Size:** none: only CI changes'))])).toEqual(
      { problems: [], pending: [] },
    )
  })

  test('An entry not made yet', () => {
    expect(check([active(big())])).toEqual({
      problems: [],
      pending: ['add-x: the entry `x` is not in the list'],
    })
  })

  test('An archived change without its entry', () => {
    expect(check([archived(big())]).problems).toEqual([
      '2027-01-15-add-x: the entry `x` is not in the list',
    ])
  })

  test('A text that differs from the approved one', () => {
    const [problem, ...rest] = check([archived(big())], {
      ...listed,
      messages: {
        ...listed.messages,
        whats_new_x_text: 'Tallenna korotusehto.',
      },
    }).problems

    expect(rest).toEqual([])
    expect(problem).toContain('Tallenna sopimuksen korotusehto.')
    expect(problem).toContain('Tallenna korotusehto.')
  })

  test('A change from before the check', () => {
    expect(check([archived('## Why\n', '2026-12-30')])).toEqual({
      problems: [],
      pending: [],
    })
  })

  test('An entry over a year old', () => {
    expect(check([archived(big())], { today: '2028-01-15' }).problems).toEqual([
      '2027-01-15-add-x: the entry `x` is not in the list',
    ])
    expect(check([archived(big())], { today: '2028-01-16' }).problems).toEqual(
      [],
    )
  })
})

describe('reading the section', () => {
  test('a wrapped text is the same text', () => {
    const wrapped = big('Tallenna sopimuksen\nkorotusehto.')

    expect(check([archived(wrapped)], listed).problems).toEqual([])
  })

  test.each([
    ['**Size:** huge', 'unknown size'],
    ['**Entry:** x', 'no line `**Size:**`'],
    ['**Size:** big\n**Entry:** x\n**Text:** t', '`**Title:**`'],
    ['**Size:** improvement', '`**Entry:**`, `**Text:**`'],
  ])('%s is refused', (body, problem) => {
    expect(check([active(section(body))]).problems).toEqual([
      expect.stringContaining(problem),
    ])
  })

  test('two sections are refused', () => {
    const twice = section('**Size:** none: a') + section('**Size:** none: b')

    expect(check([active(twice)]).problems).toEqual([
      expect.stringContaining('more than one'),
    ])
  })

  test('a size other than the list has is a difference', () => {
    const improvement = section(
      '**Size:** improvement\n**Entry:** x\n**Text:** t',
    )

    expect(check([archived(improvement)], listed).problems).toEqual([
      expect.stringContaining('`big` in the list'),
    ])
  })
})
