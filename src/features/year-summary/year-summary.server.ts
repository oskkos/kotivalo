// The year summary: the logic behind the server functions in functions.ts,
// with its dependencies passed in so Workers tests can drive it (openspec:
// year-summary). The user's flats, archived included, are the access check;
// every other read is by their ids, so the number of queries doesn't grow
// with the flats (design decision 2). Each function returns the computed
// view only: other owners' ids, payment rows and tenancies outside the year
// never reach the browser. It only reads, so it logs nothing.
import type { DepositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type { Period } from '#/features/ownership/periods'
import type { Property } from '#/features/properties/property'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import type { RecurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import type { RentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import type { TenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import type { TransactionRepository } from '#/features/transactions/transaction.repository.server'
import type { UsageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import { isoDateInFinland, type IsoDate } from '#/lib/dates'
import {
  loadPropertyData,
  userFlats,
} from '#/features/properties/property-data.server'
import { rowBreakdown } from './breakdown'
import { holderOf, holderView } from './holder'
import {
  clampYear,
  flatItems,
  flatYear,
  openingYear,
  ownedInYear,
  ownersInYear,
  shareAtEnd,
  summaryYears,
  type FlatYear,
  type FlatYearInput,
  type Holder,
  type Item,
} from './summary'
import type {
  CardOwner,
  FlatCard,
  FlatOwner,
  FlatYearView,
  PdfFlat,
  YearSummaryPdfView,
  YearSummaryView,
} from './view'

export interface YearSummaryDeps {
  /** The signed-in user. */
  userId: string
  properties: PropertyRepository
  ownership: OwnershipRepository
  tenancies: TenancyRepository
  payments: RentPaymentRepository
  depositReturns: DepositReturnRepository
  transactions: TransactionRepository
  amounts: RecurringAmountRepository
  usageCharges: UsageChargeRepository
  now: () => Date
}

const today = (deps: YearSummaryDeps) => isoDateInFinland(deps.now())

/** Every flat's data for the year, with a fixed number of queries. */
async function loadInputs(
  deps: YearSummaryDeps,
  flats: readonly Property[],
  year: (ownership: Partial<Record<string, Period[]>>) => number,
): Promise<{
  year: number
  inputs: FlatYearInput[]
  names: Record<string, string | null>
}> {
  const ids = flats.map((flat) => flat.id)
  const owners = Promise.all([
    deps.ownership.rowsFor(ids),
    deps.ownership.namesFor(ids),
  ])
  // The year's reads wait for the ownership that picks the year; the flats'
  // data runs beside both. One Promise.all awaits every read, so none can
  // fail unhandled while another is awaited.
  const ofYear = owners.then(async ([ownership]) => {
    const chosen = year(ownership)
    const [entries, returns] = await Promise.all([
      deps.transactions.forYearSummary(ids, chosen),
      deps.depositReturns.forPropertiesYear(ids, chosen),
    ])
    return { chosen, entries, returns }
  })
  const [flatData, [ownership, names], { chosen, entries, returns }] =
    await Promise.all([loadPropertyData(deps, ids), owners, ofYear])
  return {
    year: chosen,
    names,
    inputs: flats.map((flat) => {
      const { tenancies, payments, amounts, charges, usageCharges } =
        flatData[flat.id]
      return {
        propertyId: flat.id,
        housingCompany: {
          name: flat.housingCompanyName ?? null,
          businessId: flat.businessId ?? null,
          apartmentNumber: flat.apartmentNumber ?? null,
        },
        ownership: ownership[flat.id] ?? [],
        tenancies: tenancies.map((t) => ({
          id: t.id,
          // Names only: the summary also reaches a former owner, who has no
          // right to a tenant's phone or email.
          tenants: t.tenants.map(({ firstName, lastName }) => ({
            firstName,
            lastName,
          })),
          validFrom: t.validFrom,
          validTo: t.validTo,
          dueDay: t.dueDay,
          occupants: t.occupants,
          rent: t.rent,
          rentExceptions: t.rentExceptions,
          fees: t.fees,
        })),
        payments: payments.map((p) => ({
          ...p,
          fromDeposit: p.depositReturnId !== null,
        })),
        entries: entries.filter((e) => e.propertyId === flat.id),
        depositReturns: returns.filter((r) => r.propertyId === flat.id),
        charges,
        treatments: amounts.treatments,
        usageCharges,
      }
    }),
  }
}

/** Each row's amount alone, for the summary's table. */
const rowCents = (rows: FlatYear['rows']): FlatCard['rows'] => ({
  '2.1': rows['2.1'].cents,
  '2.2': rows['2.2'].cents,
  '2.3': rows['2.3'].cents,
  '2.4': rows['2.4'].cents,
  '2.5': rows['2.5'].cents,
})

/** The ownership of the flats with these ids. */
const pick = (
  ownership: Partial<Record<string, Period[]>>,
  ids: ReadonlySet<string>,
): Partial<Record<string, Period[]>> =>
  Object.fromEntries(Object.entries(ownership).filter(([id]) => ids.has(id)))

/** The periods of every flat in one list. */
const periodsOf = (ownership: Partial<Record<string, Period[]>>): Period[] =>
  Object.values(ownership).flat() as Period[]

/**
 * The years of the holder's shares across the flats, oldest first. An own
 * share without any (a member with no share) uses the whole flats' years,
 * of `visible` (the flats with access) when given.
 */
function yearsOf(
  periods: readonly Period[],
  holder: Holder,
  day: IsoDate,
  visible: readonly Period[] = periods,
): number[] {
  const years = summaryYears(periods, holder, day)
  return years.length > 0
    ? years
    : summaryYears(visible, { kind: 'whole' }, day)
}

const isYou = (deps: YearSummaryDeps, userId: string) => userId === deps.userId

/** The owners of a flat in the year as a card shows them, you first. */
function cardOwners(
  deps: YearSummaryDeps,
  input: FlatYearInput,
  names: Record<string, string | null>,
  year: number,
  day: IsoDate,
): CardOwner[] {
  return ownersInYear(input.ownership, year, day)
    .map((userId) => ({
      userId,
      name: names[userId] ?? null,
      share: shareAtEnd(input.ownership, { kind: 'owner', userId }, year, day),
      isYou: isYou(deps, userId),
    }))
    .sort(
      (a, b) =>
        Number(b.isYou) - Number(a.isYou) ||
        (a.name ?? '').localeCompare(b.name ?? ''),
    )
    .map(({ name, share, isYou: you }) => ({ name, share, isYou: you }))
}

/**
 * The year summary: a card per flat the holder had a share in during the
 * year, archived flats included, and the other flats named. The holder is the
 * user's own share, another owner of the user's flats (`person`: their id)
 * or the whole flats (`person`: `whole`). Without `year` it opens on the
 * opening year; a year outside the range opens the nearest.
 */
export async function loadYearSummary(
  deps: YearSummaryDeps,
  year?: number,
  person?: string,
): Promise<YearSummaryView> {
  return (await summarise(deps, year, person)).view
}

/** The year summary with the flat years it was computed from. */
async function summarise(
  deps: YearSummaryDeps,
  year: number | undefined,
  person: string | undefined,
) {
  const day = today(deps)
  const { accessible, former } = await userFlats(deps, { former: true })
  const flats = [...accessible, ...former]
  const formerIds = new Set(former.map((flat) => flat.id))
  const accessibleIds = new Set(accessible.map((flat) => flat.id))
  let years: number[] = []
  let holder = { kind: 'owner', userId: deps.userId } as Holder
  const loaded = await loadInputs(deps, flats, (ownership) => {
    // A former flat never makes someone a known person, and only the own
    // share's years count it.
    const visible = periodsOf(pick(ownership, accessibleIds))
    holder = holderOf(deps.userId, visible, person)
    const own = holder.kind === 'owner' && holder.userId === deps.userId
    years = yearsOf(own ? periodsOf(ownership) : visible, holder, day, visible)
    return year === undefined ? openingYear(years, day) : clampYear(years, year)
  })
  const ownShare = holder.kind === 'owner' && holder.userId === deps.userId
  const cards: FlatCard[] = []
  const results = new Map<string, FlatYear>()
  const notIncluded: YearSummaryView['notIncluded'] = []
  for (const [i, input] of loaded.inputs.entries()) {
    const flat = flats[i]
    const isFormer = formerIds.has(flat.id)
    if (isFormer && !ownShare) {
      continue
    }
    const result = flatYear(input, holder, loaded.year, day, {
      ownDaysOnly: isFormer,
    })
    if (!result.included) {
      if (holder.kind === 'owner' && !isFormer) {
        notIncluded.push({
          propertyId: flat.id,
          streetAddress: flat.streetAddress,
        })
      }
      continue
    }
    results.set(flat.id, result)
    const { '2.1': income, ...costRows } = result.rows
    cards.push({
      propertyId: flat.id,
      streetAddress: flat.streetAddress,
      housingCompanyName: result.details.name,
      businessId: result.details.businessId,
      share: result.details.share,
      income: income.cents,
      costs: Object.values(costRows).reduce((sum, row) => sum + row.cents, 0),
      rows: rowCents(result.rows),
      checks: result.checks,
      owners:
        holder.kind === 'whole'
          ? cardOwners(deps, input, loaded.names, loaded.year, day)
          : [],
    })
  }

  const me = { kind: 'owner', userId: deps.userId } as const
  const visibleInputs = loaded.inputs.filter((i) =>
    accessibleIds.has(i.propertyId),
  )
  // Only the own share counts the flats formerly owned.
  const count = (of: Holder, withFormer = false) =>
    (withFormer ? loaded.inputs : visibleInputs).filter((i) =>
      ownedInYear(i.ownership, of, loaded.year, day),
    ).length
  // A chosen person without a share in the year is listed with 0 flats, so
  // the selector stays and the choice stays marked.
  const chosen =
    holder.kind === 'owner' && holder.userId !== deps.userId
      ? [holder.userId]
      : []
  const people = [
    ...new Set([
      ...visibleInputs.flatMap((i) =>
        ownersInYear(i.ownership, loaded.year, day),
      ),
      ...chosen,
    ]),
  ]
    .filter((userId) => userId !== deps.userId)
    .map((userId) => ({
      userId,
      name: loaded.names[userId] ?? null,
      flats: count({ kind: 'owner', userId }),
    }))
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))

  const view: YearSummaryView = {
    today: day,
    year: loaded.year,
    years,
    holder: holderView(deps.userId, holder, loaded.names),
    people,
    counts: { own: count(me, true), whole: count({ kind: 'whole' }) },
    flats: cards,
    notIncluded,
  }
  return { view, holder, flats, loaded, results, day }
}

/** The owners of a whole flat with their row 2.1, you first. */
function flatOwners(
  deps: YearSummaryDeps,
  input: FlatYearInput,
  names: Record<string, string | null>,
  year: number,
  day: IsoDate,
): FlatOwner[] {
  return ownersInYear(input.ownership, year, day)
    .map((userId) => {
      const own = flatYear(input, { kind: 'owner', userId }, year, day)
      return {
        userId,
        name: names[userId] ?? null,
        share: own.details.share,
        income: own.rows['2.1'].cents,
        isYou: isYou(deps, userId),
      }
    })
    .sort(
      (a, b) =>
        Number(b.isYou) - Number(a.isYou) ||
        (a.name ?? '').localeCompare(b.name ?? ''),
    )
}

/**
 * Everything the year summary PDF shows, for the same holder and year as the
 * page: the cards and each flat's full year, computed once.
 * Both lists are unsorted, one flat per card in the same order: the document
 * sorts them by address in the user's language. The PDF is built in the browser.
 */
export async function loadYearSummaryPdf(
  deps: YearSummaryDeps,
  year?: number,
  person?: string,
): Promise<YearSummaryPdfView> {
  const { view, holder, flats, loaded, results, day } = await summarise(
    deps,
    year,
    person,
  )
  const byId = new Map(flats.map((flat, i) => [flat.id, i]))
  const pdfFlats = view.flats.map((card): PdfFlat => {
    const flat = flats[byId.get(card.propertyId) ?? 0]
    const input = loaded.inputs[byId.get(card.propertyId) ?? 0]
    const result = results.get(card.propertyId)
    if (!result) {
      throw new Error('A card without its flat year')
    }
    return {
      propertyId: flat.id,
      streetAddress: flat.streetAddress,
      postcode: flat.postcode,
      city: flat.city,
      owners:
        holder.kind === 'whole'
          ? flatOwners(deps, input, loaded.names, loaded.year, day)
          : [],
      rows: result.rows,
      outside: result.outside,
      details: result.details,
      checks: result.checks,
    }
  })
  return {
    holder: view.holder,
    holderName:
      holder.kind === 'whole' ? '' : (loaded.names[holder.userId] ?? null),
    today: view.today,
    year: view.year,
    cards: view.flats,
    notIncluded: view.notIncluded,
    flats: pdfFlats,
  }
}

/**
 * A flat's form 7H page for the year: not found unless the user can see the
 * flat (archived included), and no figures in a year without the holder's
 * share. The holder is chosen as in the summary, among the owners of all
 * the user's flats. Without `year` it opens on the opening year of the
 * holder's years in this flat.
 */
export async function loadFlatYear(
  deps: YearSummaryDeps,
  propertyId: string,
  year?: number,
  person?: string,
): Promise<FlatYearView> {
  const day = today(deps)
  const { accessible, former } = await userFlats(deps, { former: true })
  const flat = [...accessible, ...former].find((f) => f.id === propertyId)
  if (!flat) {
    return { ok: false, reason: 'property_not_found' }
  }
  // A flat the user formerly owned opens for the own share, whatever `person`
  // says, and with no owners.
  const isFormer = !accessible.some((f) => f.id === propertyId)
  // The other flats of the summary need every flat's ownership. Another
  // owner is known from all the user's flats, as in the summary, so an owner
  // of another flat gets this flat's no-share state with their name; a
  // former flat never makes someone a known person.
  const named = !isFormer && person !== undefined && person !== 'whole'
  const [ownership, names] = await Promise.all([
    deps.ownership.rowsFor([...accessible, ...former].map((f) => f.id)),
    named
      ? deps.ownership.namesFor(accessible.map((f) => f.id))
      : Promise.resolve<Record<string, string | null>>({}),
  ])
  const accessibleIds = new Set(accessible.map((f) => f.id))
  const holder = holderOf(
    deps.userId,
    periodsOf(pick(ownership, accessibleIds)),
    isFormer ? undefined : person,
  )
  const loaded = await loadInputs(deps, [flat], (ownership) => {
    const periods = periodsOf(ownership)
    return year ?? openingYear(yearsOf(periods, holder, day), day)
  })
  // As in the summary, only the own share counts the flats formerly owned.
  const own = holder.kind === 'owner' && holder.userId === deps.userId
  const flats = (own ? [...accessible, ...former] : accessible)
    .filter((f) => ownedInYear(ownership[f.id] ?? [], holder, loaded.year, day))
    .map((f) => ({
      propertyId: f.id,
      streetAddress: f.streetAddress,
      share: shareAtEnd(ownership[f.id] ?? [], holder, loaded.year, day),
    }))
  const [input] = loaded.inputs
  const { included, rows, outside, details, checks } = flatYear(
    input,
    holder,
    loaded.year,
    day,
    { ownDaysOnly: isFormer },
  )
  const breakdown = rowBreakdown(
    flatItems(input, holder, loaded.year, day, { ownDaysOnly: isFormer }).items,
    { rows, outside },
  )
  const owners =
    holder.kind === 'whole' && included
      ? flatOwners(deps, input, loaded.names, loaded.year, day)
      : []
  return {
    ok: true,
    today: day,
    year: loaded.year,
    property: {
      id: flat.id,
      streetAddress: flat.streetAddress,
      postcode: flat.postcode,
      city: flat.city,
    },
    holder: holderView(deps.userId, holder, { ...names, ...loaded.names }),
    owners,
    former: isFormer,
    flats,
    flat: included ? { rows, outside, details, checks, breakdown } : null,
  }
}

/** A flat's whole year: everyone's amounts at 10000 basis points. */
export interface WholeFlatYear {
  flat: Property
  today: IsoDate
  /** The years the flat had an owner with a share, oldest first. */
  years: number[]
  year: number
  input: FlatYearInput
  items: Item[]
  outside: Item[]
  result: FlatYear
}

/**
 * A flat's year for the whole flat (openspec: ledger, "The income and costs
 * page"): its items and form 7H rows, so a list of them adds up to the whole
 * flat's form 7H page. Null unless the user has access to the flat now, archived
 * included; a former owner has none. Without `year` it is the current year,
 * and a year outside the flat's years is the nearest.
 */
export async function loadWholeFlatYear(
  deps: YearSummaryDeps,
  propertyId: string,
  year?: number,
): Promise<WholeFlatYear | null> {
  const day = today(deps)
  const { accessible } = await userFlats(deps, { former: false })
  const flat = accessible.find((f) => f.id === propertyId)
  if (!flat) {
    return null
  }
  const whole: Holder = { kind: 'whole' }
  let years: number[] = []
  const loaded = await loadInputs(deps, [flat], (ownership) => {
    years = summaryYears(periodsOf(ownership), whole, day)
    return clampYear(years, year ?? Number(day.slice(0, 4)))
  })
  const [input] = loaded.inputs
  const { items, outside } = flatItems(input, whole, loaded.year, day)
  return {
    flat,
    today: day,
    years,
    year: loaded.year,
    input,
    items,
    outside,
    result: flatYear(input, whole, loaded.year, day),
  }
}
