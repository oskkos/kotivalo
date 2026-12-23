import { describe, expect, test } from 'vitest'
import type { Status, TermBank } from '../terms/term-bank.ts'
import { termWeek, termsPage } from './terms.ts'

const word = (term: string, status: Status) => ({ term, match: [term], status })
const bank: TermBank = {
  rent: {
    definition: 'What the tenant pays.',
    fi: word('vuokra', 'verified'),
    sv: word('hyra', 'reviewed'),
    en: word('rent', 'proposed'),
  },
  flat: {
    definition: 'A rental flat.',
    fi: word('asunto', 'verified'),
    sv: word('bostad', 'derived'),
    en: word('flat', 'proposed'),
  },
}

describe('Term bank page', () => {
  test('counts the words of each language by status', () => {
    const page = termsPage(bank, [])
    expect(page).toMatch(/\| proposed \| .* \| 0 \| 0 \| 2 \|/)
    expect(page).toMatch(/\| verified \| .* \| 2 \| 0 \| 0 \|/)
  })

  test('lists the terms with a word to confirm', () => {
    const page = termsPage(
      { ...bank, share: { ...bank.rent, en: word('share', 'verified') } },
      [],
    )
    expect(page).toContain(
      '| `rent` | vuokra | hyra | **rent** (proposed) | What the tenant pays. |',
    )
    expect(page).toContain(
      '| `flat` | asunto | **bostad** (derived) | **flat** (proposed) | A rental flat. |',
    )
    expect(page).not.toContain('`share`')
  })

  test("reads a week's words from the bank as it was", () => {
    const json = JSON.stringify({ $schema: './terms.schema.json', ...bank })
    expect(termWeek('2026-12-23', json)).toEqual({
      date: '2026-12-23',
      open: 3,
      confirmed: 3,
    })
  })

  test('says how to get the history when Git has only a part of it', () => {
    const page = termsPage(bank, undefined)
    expect(page).toContain('git fetch --unshallow')
    expect(page).not.toContain('```mermaid')
  })
})
