// The term bank page: how sure the bank is of its words in each language, how
// that has changed, and the words no source or fluent speaker has confirmed.
import {
  LANGUAGES,
  STATUSES,
  countStatuses,
  type Status,
  type TermBank,
} from '../terms/term-bank.ts'
import { lineChart } from './chart.ts'
import { NO_HISTORY } from './growth.ts'
import { cell, code, page, table } from './markdown.ts'

export const TERM_BANK = 'i18n/terms.json'

const LANGUAGE_NAMES = { fi: 'Finnish', sv: 'Swedish', en: 'English' }

const MEANINGS: Record<Status, string> = {
  proposed: 'a suggestion with no source yet',
  derived: 'built from sources, e.g. a compound of verified words',
  verified: 'an authoritative source uses it in this meaning',
  reviewed: 'accepted by a person fluent in the language',
}

/** One week's words, the three languages together. */
export interface TermWeek {
  date: string
  /** Proposed or derived. */
  open: number
  /** Verified or reviewed. */
  confirmed: number
}

/** Reads the bank as it was; only the statuses, as its other fields varied. */
export function termWeek(date: string, json: string): TermWeek {
  const bank = JSON.parse(json) as TermBank
  delete bank.$schema
  const counts = LANGUAGES.map((language) => countStatuses(bank, language))
  const sum = (status: Status) =>
    counts.reduce((total, count) => total + count[status], 0)
  return {
    date,
    open: sum('proposed') + sum('derived'),
    confirmed: sum('verified') + sum('reviewed'),
  }
}

export function termsPage(
  bank: TermBank,
  /** Undefined when Git doesn't have the whole history. */
  weeks: TermWeek[] | undefined,
): string {
  const counts = LANGUAGES.map((language) => countStatuses(bank, language))
  const isOpen = (status: Status) =>
    status === 'proposed' || status === 'derived'
  const open = Object.entries(bank)
    .filter(([, term]) => LANGUAGES.some((l) => isOpen(term[l].status)))
    .map(([id, term]) => [
      code(id),
      ...LANGUAGES.map((language) => {
        const { term: word, status } = term[language]
        return isOpen(status) ? `**${cell(word)}** (${status})` : cell(word)
      }),
      cell(term.definition),
    ])
  return page(
    {
      title: 'Term bank',
      description:
        'How sure the term bank is of its Finnish, Swedish and English words, and the words still to confirm.',
      order: 8,
    },
    [
      `The ${String(Object.keys(bank).length)} terms of \`${TERM_BANK}\`, by how sure each language's word is. The status comes from the sources behind the word.`,
      '',
      table(
        ['Status', 'Meaning', ...LANGUAGES.map((l) => LANGUAGE_NAMES[l])],
        STATUSES.map((status) => [
          status,
          MEANINGS[status],
          ...counts.map((count) => String(count[status])),
        ]),
      ),
      '',
      '## Trend',
      '',
      ...(weeks === undefined
        ? [NO_HISTORY]
        : [
            'The words of the three languages together, a point a week. Open words are proposed or derived, confirmed ones verified or reviewed.',
            '',
            lineChart(
              'Words in the term bank',
              weeks.map((week) => week.date),
              [
                { name: 'Open', values: weeks.map((week) => week.open) },
                {
                  name: 'Confirmed',
                  values: weeks.map((week) => week.confirmed),
                },
              ],
            ),
            '',
            table(
              ['Date', 'Open', 'Confirmed'],
              weeks.map((week) => [
                week.date,
                String(week.open),
                String(week.confirmed),
              ]),
            ),
          ]),
      '',
      '## Words to confirm',
      '',
      'The terms with an open word, in bold with its status: the list for a fluent speaker to check.',
      '',
      open.length === 0
        ? 'None.'
        : table(
            ['Term', ...LANGUAGES.map((l) => LANGUAGE_NAMES[l]), 'Definition'],
            open,
          ),
    ].join('\n'),
  )
}
