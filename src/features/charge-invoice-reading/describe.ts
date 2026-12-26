// The card's sentences (openspec: charge-invoice-reading, "The charge invoice
// card"): a suggestion's changes, mentions and problems in the user's
// language. Kept apart from the component so each sentence is a plain
// function of the suggestion, the reading and the flat's charge names.
import { chargeKindLabel, chargeName } from '#/lib/charge-labels'
import {
  formatDate,
  formatMoney,
  formatMonth,
  formatMonthRange,
} from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { ChargeRef } from './match'
import type { Change, Mention, Problem } from './suggest'
import type { PointStatus, StoredLine, StoredReading } from './stored-reading'
import type { ChargeLabels } from './labels'

/** A charge's name: the flat's own for a financing or usage charge. */
export function chargeLabel(ref: ChargeRef, labels: ChargeLabels): string {
  switch (ref.type) {
    case 'maintenance':
      return m.amounts_maintenance_charge()
    case 'financing':
      return (
        labels.financing.find((charge) => charge.id === ref.id)?.name ??
        m.amounts_financing_charge()
      )
    case 'usage': {
      const charge = labels.usage.find((c) => c.id === ref.id)
      return charge ? chargeName(charge) : ''
    }
  }
}

/** A monthly amount, per occupant where the usage charge is. */
const perMonth = (cents: number, perOccupant: boolean) =>
  perOccupant
    ? m.usage_charge_per_occupant_amount({ amount: formatMoney(cents) })
    : m.amounts_per_month({ amount: formatMoney(cents) })

/** `previous → amount`, or the amount alone for a charge without one. */
const arrow = (previous: number | null, amount: string) =>
  previous === null ? amount : `${formatMoney(previous)} → ${amount}`

const isPerOccupant = (ref: ChargeRef, labels: ChargeLabels) =>
  ref.type === 'usage' &&
  labels.usage.find((charge) => charge.id === ref.id)?.basis === 'per_occupant'

/** One change as a sentence. */
export function describeChange(change: Change, labels: ChargeLabels): string {
  switch (change.type) {
    case 'amount': {
      const amount = arrow(
        change.previous,
        perMonth(change.amount, isPerOccupant(change.target, labels)),
      )
      const name = chargeLabel(change.target, labels)
      const date = formatDate(change.from)
      return change.correction
        ? m.charge_invoice_change_correction({ name, amount, date })
        : m.charge_invoice_change_amount({ name, amount, date })
    }
    case 'new_financing':
      return m.charge_invoice_change_new_financing({
        name: change.name,
        amount: perMonth(change.amount, false),
        date: formatDate(change.from),
      })
    case 'new_usage':
      return m.charge_invoice_change_new_usage({
        name: chargeName({
          kind: change.kind,
          description: change.description,
        }),
        amount: perMonth(change.amount, change.basis === 'per_occupant'),
        date: formatDate(change.from),
      })
    case 'one_off':
      return m.charge_invoice_change_one_off({
        name: m.amounts_maintenance_charge(),
        month: formatMonth(
          Number(change.month.slice(0, 4)),
          Number(change.month.slice(5, 7)),
        ),
        amount: arrow(change.previous, formatMoney(change.amount)),
      })
  }
}

/** What a line is called: as printed, or by its type when the name is unknown. */
export function lineLabel(line: Pick<StoredLine, 'type' | 'name'>): string {
  if (line.name !== '') {
    return line.name
  }
  switch (line.type) {
    case 'maintenance':
      return m.amounts_maintenance_charge()
    case 'extra_maintenance':
      return m.charge_invoice_line_extra_maintenance()
    case 'financing':
      return m.amounts_financing_charge()
    case 'water':
    case 'parking':
    case 'sauna':
      return chargeKindLabel[line.type]()
    case 'telecom':
      return m.charge_invoice_line_telecom()
    case 'project':
      return m.charge_invoice_line_project()
    case 'other':
      return m.charge_invoice_line_other()
  }
}

/** What a period's line is called. */
const lineName = (reading: StoredReading, period: number, line: number) =>
  lineLabel(reading.periods[period].lines[line])

/** A project fee with its amount and months, for the user to record. */
function describeProjectFee(
  reading: StoredReading,
  period: number,
  line: number,
): string {
  const { start, end, lines } = reading.periods[period]
  const name = lineName(reading, period, line)
  const { amount } = lines[line]
  // A period without a start has no mentions.
  const from = (start ?? '').slice(0, 7)
  const to = (end ?? start ?? '').slice(0, 7)
  const month = formatMonthRange(from, to)
  return amount === null
    ? m.charge_invoice_mention_project_fee_unknown({ name, month })
    : m.charge_invoice_mention_project_fee({
        name,
        month,
        amount: from === to ? formatMoney(amount) : perMonth(amount, false),
      })
}

/** One mention as a sentence. */
export function describeMention(
  mention: Mention,
  reading: StoredReading,
  labels: ChargeLabels,
): string {
  switch (mention.type) {
    case 'project_fee':
      return describeProjectFee(reading, mention.period, mention.line)
    case 'extra_maintenance_left':
      return m.charge_invoice_mention_extra_maintenance({
        name: lineName(reading, mention.period, mention.line),
      })
    case 'extra_maintenance_alone':
      return m.charge_invoice_mention_extra_maintenance_alone({
        name: lineName(reading, mention.period, mention.line),
      })
    case 'missing_from_invoice':
      return m.charge_invoice_mention_missing({
        name: chargeLabel(mention.target, labels),
      })
    case 'occupants_differ':
      return m.charge_invoice_mention_occupants({
        name: chargeLabel(mention.target, labels),
        invoice: String(mention.invoice),
        tenancy: String(mention.tenancy),
      })
    case 'before_ownership':
      return m.charge_invoice_mention_before_ownership()
    case 'older_than_charges':
      return m.charge_invoice_mention_older({
        name: chargeLabel(mention.target, labels),
      })
    case 'amount_unknown':
      return m.charge_invoice_mention_unknown({
        name: lineName(reading, mention.period, mention.line),
      })
  }
}

/** One problem, blocking or a warning, as a sentence. */
export function describeProblem(
  problem: Problem,
  reading: StoredReading,
): string {
  switch (problem.type) {
    case 'start_missing':
      return m.charge_invoice_problem_start()
    case 'needs_choice':
      return m.charge_invoice_problem_choice({
        name: lineName(reading, problem.period, problem.line),
      })
    case 'total_differs':
      return problem.sum === null
        ? m.charge_invoice_problem_total_unknown({
            total: formatMoney(problem.total),
          })
        : m.charge_invoice_problem_total({
            sum: formatMoney(problem.sum),
            total: formatMoney(problem.total),
          })
    case 'unit_differs':
      return m.charge_invoice_problem_unit({ unit: problem.unit })
    case 'company_differs':
      return m.charge_invoice_problem_company({ company: problem.company })
  }
}

/** What a summary point's status is called on the card and the correction page. */
export function pointLabel(status: PointStatus): string {
  switch (status) {
    case 'decided':
      return m.paper_point_decided()
    case 'proposed':
      return m.paper_point_proposed()
    case 'info':
      return m.paper_point_info()
  }
}
