// What the open demo's data must hold (openspec: public-demo, "The demo's
// flats show what Plus adds"). The demo's setup reads the filled database with
// these queries and checks the rows before they are exported.

export interface DemoRows {
  users: { id: string; email: string }[]
  plus: { user_id: string }[]
  /** The two people's ownership periods that are in force. */
  shares: { street: string; user_id: string; share: number }[]
  tenancies: {
    id: string
    street: string
    valid_from: string
    valid_to: string | null
  }[]
  payments: { tenancy_id: string; month: string }[]
  /** The years each person's flats have entries in. */
  entryYears: { user_id: string; year: string }[]
  readings: { street: string }[]
}

/** The queries of `DemoRows`, for the two people's addresses. */
export function demoQueries(emails: {
  annika: string
  oskari: string
}): Record<keyof DemoRows, string> {
  // The addresses are the setup's own: a tag of letters, digits and hyphens.
  const people = `SELECT id FROM user WHERE email IN ('${emails.annika}', '${emails.oskari}')`
  const theirs = `SELECT property_id FROM ownership_periods WHERE user_id IN (${people})`
  return {
    users: `SELECT id, email FROM user WHERE id IN (${people})`,
    plus: `SELECT user_id FROM plus_subscriptions WHERE user_id IN (${people})`,
    shares: `SELECT p.street_address AS street, o.user_id, o.share FROM ownership_periods o JOIN properties p ON p.id = o.property_id WHERE o.user_id IN (${people}) AND o.valid_to IS NULL`,
    tenancies: `SELECT t.id, p.street_address AS street, t.valid_from, t.valid_to FROM tenancies t JOIN properties p ON p.id = t.property_id WHERE t.property_id IN (${theirs})`,
    payments: `SELECT tenancy_id, month FROM rent_payments WHERE tenancy_id IN (SELECT id FROM tenancies WHERE property_id IN (${theirs}))`,
    entryYears: `SELECT DISTINCT o.user_id, substr(t.date, 1, 4) AS year FROM transactions t JOIN ownership_periods o ON o.property_id = t.property_id WHERE o.user_id IN (${people})`,
    readings: `SELECT p.street_address AS street FROM charge_invoice_readings r JOIN property_documents d ON d.id = r.document_id JOIN properties p ON p.id = d.property_id WHERE d.property_id IN (${theirs})`,
  }
}

const SHARED = 'Koivukatu 8 A 14'

const EXPECTED_SHARES = {
  annika: {
    [SHARED]: 5000,
    'Satamakatu 2 C 5': 10000,
    'Esimerkkikatu 5 A 6': 10000,
  },
  oskari: { [SHARED]: 5000, 'Kuusikuja 3 B 12': 10000 },
}

/** The flats that have a tenant when the data is filled in. */
const LET = [SHARED, 'Esimerkkikatu 5 A 6', 'Kuusikuja 3 B 12']

/** `YYYY-MM` of the month before `YYYY-MM`. */
export function monthBefore(month: string): string {
  const [year = 0, number = 0] = month.split('-').map(Number)
  return number === 1
    ? `${String(year - 1)}-12`
    : `${String(year)}-${String(number - 1).padStart(2, '0')}`
}

/** What is wrong with the data filled in during `month` (`YYYY-MM`). */
export function demoDataProblems(
  rows: DemoRows,
  emails: { annika: string; oskari: string },
  month: string,
): string[] {
  const problems: string[] = []
  const idOf = (email: string) =>
    rows.users.find((user) => user.email === email)?.id
  const people = { annika: idOf(emails.annika), oskari: idOf(emails.oskari) }
  const hasPlus = (id: string | undefined) =>
    rows.plus.some((row) => row.user_id === id)
  if (!hasPlus(people.annika)) {
    problems.push('Annika has no Plus')
  }
  if (hasPlus(people.oskari)) {
    problems.push('Oskari has Plus')
  }

  for (const role of ['annika', 'oskari'] as const) {
    const held = rows.shares.filter((row) => row.user_id === people[role])
    const describe = (shares: [string, number][]) =>
      JSON.stringify(shares.sort(([a], [b]) => a.localeCompare(b)))
    const actual = describe(held.map((row) => [row.street, row.share]))
    if (actual !== describe(Object.entries(EXPECTED_SHARES[role]))) {
      problems.push(`${role} owns ${actual}`)
    }
    const years = rows.entryYears
      .filter((row) => row.user_id === people[role])
      .map((row) => row.year)
    const thisYear = month.slice(0, 4)
    for (const year of [String(Number(thisYear) - 1), thisYear]) {
      if (!years.includes(year)) {
        problems.push(`${role} has no entry in ${year}`)
      }
    }
  }

  // Oskari's flats that no co-owner with Plus covers count toward the limit.
  const counted = rows.shares
    .filter((row) => row.user_id === people.oskari)
    .filter(
      (row) =>
        !rows.shares.some(
          (other) => other.street === row.street && hasPlus(other.user_id),
        ),
    )
    .map((row) => row.street)
  if (counted.join() !== 'Kuusikuja 3 B 12') {
    problems.push(`Oskari's limit counts ${counted.join(', ') || 'nothing'}`)
  }

  for (const street of LET) {
    const inForce = rows.tenancies.some(
      (tenancy) =>
        tenancy.street === street &&
        tenancy.valid_from.slice(0, 7) <= month &&
        (tenancy.valid_to === null || tenancy.valid_to.slice(0, 7) >= month),
    )
    if (!inForce) {
      problems.push(`${street} has no tenancy in force`)
    }
  }

  for (const tenancy of rows.tenancies) {
    // This month's rent is unpaid on the shared flat only.
    const paidTo = tenancy.street === SHARED ? monthBefore(month) : month
    const end = tenancy.valid_to?.slice(0, 7)
    const last = end !== undefined && end < paidTo ? end : paidTo
    const latest = rows.payments
      .filter((payment) => payment.tenancy_id === tenancy.id)
      .map((payment) => payment.month.slice(0, 7))
      .sort()
      .at(-1)
    if (tenancy.valid_from.slice(0, 7) <= last && latest !== last) {
      problems.push(
        `${tenancy.street}: rent is paid to ${latest ?? 'no month'}, not ${last}`,
      )
    }
  }

  if (rows.readings.length === 0) {
    problems.push('No paper has a stored reading')
  }
  return problems
}
