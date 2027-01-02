// The entries of what is new, newest first (openspec: whats-new, "The
// entries of what is new"). A new entry goes on top, also after a rebase: one
// below an entry already seen would never light the dot. This file imports
// nothing, so that `pnpm news:check` can load it in Node.

interface Common {
  id: string
  /** `YYYY-MM`. */
  month: string
  /** The feature comes with Kotivalo Plus. */
  plus: boolean
}

export type Entry =
  | (Common & {
      size: 'big'
      /** The page's name in the user guide, the same in every language. */
      guide: string
    })
  | (Common & { size: 'improvement' })

export const ENTRIES = [
  {
    id: 'buy-plus',
    month: '2027-01',
    size: 'big',
    plus: false,
    guide: 'kotivalo-plussan-ostaminen',
  },
  {
    id: 'rent-increase',
    month: '2026-12',
    size: 'big',
    plus: false,
    guide: 'vuokrankorotus',
  },
  {
    id: 'several-tenants',
    month: '2026-12',
    size: 'improvement',
    plus: false,
  },
  {
    id: 'attention',
    month: '2026-12',
    size: 'big',
    plus: false,
    guide: 'asunnot',
  },
  { id: 'wide-screens', month: '2026-12', size: 'improvement', plus: false },
  {
    id: 'tax-help',
    month: '2026-12',
    size: 'big',
    plus: false,
    guide: 'kysy-verotuksesta',
  },
  { id: 'building-info', month: '2026-12', size: 'improvement', plus: false },
  {
    id: 'housing-company-papers',
    month: '2026-12',
    size: 'big',
    plus: true,
    guide: 'dokumentit',
  },
  {
    id: 'receipt-reading',
    month: '2026-12',
    size: 'big',
    plus: true,
    guide: 'tulot-ja-menot',
  },
  {
    id: 'ledger',
    month: '2026-12',
    size: 'big',
    plus: false,
    guide: 'tulot-ja-kulut-kuukausittain',
  },
  { id: 'year-rent-paid', month: '2026-12', size: 'improvement', plus: false },
  { id: 'remove-tenancy', month: '2026-12', size: 'improvement', plus: false },
  {
    id: 'rent-invoice',
    month: '2026-12',
    size: 'big',
    plus: true,
    guide: 'vuokralasku',
  },
  {
    id: 'statistics',
    month: '2026-12',
    size: 'big',
    plus: true,
    guide: 'tilasto',
  },
  {
    id: 'email-and-install',
    month: '2026-12',
    size: 'improvement',
    plus: false,
  },
  {
    id: 'recording-rights',
    month: '2026-12',
    size: 'improvement',
    plus: false,
  },
  { id: 'change-history', month: '2026-12', size: 'improvement', plus: true },
  {
    id: 'reminders',
    month: '2026-12',
    size: 'big',
    plus: true,
    guide: 'muistutukset',
  },
  {
    id: 'improvement-deduction',
    month: '2026-12',
    size: 'improvement',
    plus: false,
  },
  { id: 'one-off-months', month: '2026-12', size: 'improvement', plus: false },
] as const satisfies readonly Entry[]

export type EntryId = (typeof ENTRIES)[number]['id']

/** An entry that has its texts. */
export type ListedEntry = Entry & { id: EntryId }
