// A flat's tenancies (openspec: tenancies). Each write carries the owner
// check and the no-overlap rule in its own statement, so a role lost or a
// tenancy added between the read and the write changes nothing. The server
// checks the same rules first to give the reason.
import {
  and,
  asc,
  desc,
  eq,
  exists,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  notExists,
  or,
  sql,
  type SQL,
} from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { alias } from 'drizzle-orm/sqlite-core'
import { dayBefore, isoDateInFinland, type IsoDate } from '#/lib/dates'
import { inChunks } from '#/server/db/chunks'
import {
  depositReturns,
  properties,
  propertyAccess,
  rentPayments,
  tenancies,
  tenancyOccupants,
  tenancyRentExceptions,
  tenancyRents,
  tenancyTenants,
  tenantFeeAmounts,
  tenantFees,
  type ChargeBasis,
  type ChargeKind,
  type ContractType,
  type NoticeGiver,
} from '#/server/db/schema'
import {
  monthOf,
  type ExceptionsByTenancy,
  type MonthException,
  type Period,
} from '#/features/recurring-amounts/periods'
import type { RentPeriod, TenancyPeriods } from './month'
import { groupTenants, tenantColumns } from './tenant.repository.server'
import type { Tenant } from '#/lib/tenant-names'
import {
  applyPeriodChange,
  atomicBatch,
  atomically,
  type Db,
} from '#/server/platform/db.server'
import {
  covered,
  mayRecord,
  recordingGuard,
  type RecordingGuard,
} from '#/server/db/plan'
import {
  occupantsSequence,
  periodUndo,
  periodWrite,
  tenancyRentSequence,
  tenantFeeSequence,
  type PeriodChange,
} from '#/server/db/periods'

/** A one-off rent to set for a month `YYYY-MM` of a tenancy. */
export interface RentExceptionWrite {
  actorId: string
  propertyId: string
  tenancyId: string
  month: string
  amount: number
  note: string | null
}

/** What an owner enters for a tenancy. */
export interface TenancyFields {
  /** The tenants in order; never empty (openspec: tenancies). */
  tenants: Tenant[]
  contractType: ContractType
  /** The day the contract was made; null while it isn't made yet. */
  contractMade: IsoDate | null
  /** The start. */
  validFrom: IsoDate
  /** A fixed term's end; null for an open-ended tenancy. */
  termEnd: IsoDate | null
  dueDay: number
  /** The deposit in cents; null or left out when none is set. */
  deposit?: number | null
}

export interface Tenancy extends TenancyFields {
  id: string
  propertyId: string
  /** The last day; null while an open-ended tenancy runs. */
  validTo: IsoDate | null
  noticeGivenBy: NoticeGiver | null
  noticeDate: IsoDate | null
}

/** How a tenancy is ended. */
export interface Ending {
  noticeGivenBy: NoticeGiver
  noticeDate: IsoDate
  lastDay: IsoDate
}

/**
 * A rent write's expectation: the tenancy's latest rent period's start as
 * read, or none, so a concurrent change makes the write apply nothing.
 */
export interface RentWrite {
  actorId: string
  propertyId: string
  tenancyId: string
  /** Cents per month. */
  amount: number
  from: IsoDate
  latestStart: IsoDate | null
  /**
   * True when `from` is the start of one of the tenancy's periods: the
   * write corrects that period's amount, while it still starts there.
   */
  corrects?: boolean
  /**
   * The first period's start as read, when `from` is before it: the write
   * fills the months up to it instead of changing the latest period.
   */
  firstStart?: IsoDate
  /**
   * The month (its first day) and figure of the cost-of-living index the
   * increase used, stored with a new period (openspec: rent-increases, "The
   * index figure an increase used"). A correction and a period filled in
   * before the first one store none.
   */
  index?: { month: IsoDate; figure: number }
}

/** An occupants write's expectation: the latest period's start as read. */
export interface OccupantsWrite {
  actorId: string
  propertyId: string
  tenancyId: string
  persons: number
  from: IsoDate
  latestStart: IsoDate | null
  /** True when `from` is the latest period's start: it is corrected. */
  corrects?: boolean
}

/** A new tenant fee with its first amount from `from`. */
export interface NewFee {
  actorId: string
  propertyId: string
  tenancyId: string
  kind: ChargeKind
  basis: ChargeBasis
  /** Set for the kind `other`. */
  description: string | null
  /** Cents per month or per occupant per month. */
  amount: number
  from: IsoDate
}

/** A fee amount write's expectation: the latest period's start as read. */
export interface FeeAmountWrite {
  actorId: string
  propertyId: string
  tenancyId: string
  feeId: string
  amount: number
  from: IsoDate
  latestStart: IsoDate
  /** True when `from` is the latest period's start: it is corrected. */
  corrects?: boolean
}

/** A fee undo's expectation; no previous start means removing the fee. */
export interface FeeUndo {
  actorId: string
  propertyId: string
  tenancyId: string
  feeId: string
  latestStart: IsoDate
  previousStart: IsoDate | null
}

/** An undo's expectation: the latest and previous rent periods' starts. */
export interface RentUndo {
  actorId: string
  propertyId: string
  tenancyId: string
  latestStart: IsoDate
  previousStart: IsoDate
}

/** A fee the tenant pays on top of the rent, with its amount periods. */
export interface TenantFee {
  id: string
  tenancyId: string
  kind: ChargeKind
  basis: ChargeBasis
  /** Set for the kind `other`. */
  description: string | null
  /** Cents per month or per occupant per month, oldest first. */
  amounts: Period<number>[]
}

/**
 * A tenancy's rent account (openspec: rent-invoices). Read apart from the
 * tenancy, so the account never travels with a tenancy read on a flat Plus
 * doesn't cover: the server decides who gets it.
 */
export interface RentAccount {
  /** `FI` and 16 digits. */
  iban: string
  holder: string
  /** The creditor reference, 9 digits; null for an account saved without one. */
  reference: string | null
}

/** A rent account to save: the reference is `candidate` unless the tenancy has one. */
export interface RentAccountWrite {
  actorId: string
  propertyId: string
  tenancyId: string
  iban: string
  holder: string
  /** A reference to give the tenancy if it has none. */
  candidate: string
  now: Date
}

/** `applied` with the tenancy's reference, a `candidate` already in use, or nothing applied. */
export type RentAccountResult =
  | { result: 'applied'; reference: string }
  | { result: 'reference_taken' }
  | { result: 'not_applied' }

/** A write the unique index on `tenancies.reference` refused. */
function isReferenceTaken(error: unknown): boolean {
  for (let e: unknown = error; e instanceof Error; e = e.cause) {
    if (e.message.includes('tenancies.reference')) {
      return true
    }
  }
  return false
}

/**
 * The value of `contract_made` to store: the date, or for a contract not made
 * the day the state was stored, which nothing reads (see the column).
 */
function placeholderFor(fields: TenancyFields, now: Date): IsoDate {
  return fields.contractMade ?? isoDateInFinland(now)
}

const columns = {
  id: tenancies.id,
  propertyId: tenancies.propertyId,
  contractType: tenancies.contractType,
  // A contract not made reads as no date: the stored one is a placeholder.
  contractMade: sql<IsoDate | null>`case when ${tenancies.contractPending} then null else ${tenancies.contractMade} end`,
  validFrom: tenancies.validFrom,
  validTo: tenancies.validTo,
  termEnd: tenancies.termEnd,
  dueDay: tenancies.dueDay,
  noticeGivenBy: tenancies.noticeGivenBy,
  noticeDate: tenancies.noticeDate,
  deposit: tenancies.deposit,
}

export function tenancyRepository(db: Db) {
  const other = alias(tenancies, 'other_tenancy')

  /** The tenancies' columns joined with their tenants, in the tenants' order. */
  const selectWithTenants = () =>
    db
      .select({
        tenancy: columns,
        tenant: tenantColumns,
      })
      .from(tenancies)
      .leftJoin(tenancyTenants, eq(tenancyTenants.tenancyId, tenancies.id))

  /**
   * An insert of the tenancy's tenants, one statement each, under the same
   * condition as the tenancy's own write: the row goes in only if the
   * condition holds (a refused tenancy has no tenants either).
   */
  const tenantInserts = (
    tenancyId: string,
    tenants: readonly Tenant[],
    condition: SQL | undefined,
  ) =>
    tenants.map((tenant, position) =>
      db.insert(tenancyTenants).select(
        db
          .select({
            id: sql<string>`${crypto.randomUUID()}`.as('id'),
            tenancyId: tenancies.id,
            position: sql<number>`${position}`.as('position'),
            firstName: sql<string>`${tenant.firstName}`.as('first_name'),
            lastName: sql<string | null>`${tenant.lastName}`.as('last_name'),
            phone: sql<string | null>`${tenant.phone}`.as('phone'),
            email: sql<string | null>`${tenant.email}`.as('email'),
          })
          .from(tenancies)
          .where(and(eq(tenancies.id, tenancyId), condition)),
      ),
    )

  /**
   * The actor may record on the flat: an owner within their plan (openspec:
   * plus). The check inside each write.
   */
  const mayRecordOn = (actorId: string, propertyId: unknown) =>
    mayRecord(db, actorId, propertyId)

  /**
   * No other tenancy of the flat overlaps `from`–`to` (none: indefinitely).
   * `except` leaves out the tenancy being changed.
   */
  const noOverlap = (
    propertyId: string,
    from: IsoDate,
    to: IsoDate | null,
    except?: string,
  ): SQL | undefined =>
    notExists(
      db
        .select({ one: sql`1` })
        .from(other)
        .where(
          and(
            eq(other.propertyId, propertyId),
            except === undefined ? undefined : ne(other.id, except),
            to === null ? undefined : lte(other.validFrom, to),
            or(isNull(other.validTo), gte(other.validTo, from)),
          ),
        ),
    )

  /**
   * None of the tenancy's rent payments falls outside the months of
   * `from`–`to` (none: indefinitely), so payments stay inside their tenancy.
   */
  const paymentsInside = (from: IsoDate, to: IsoDate | null): SQL =>
    notExists(
      db
        .select({ one: sql`1` })
        .from(rentPayments)
        .where(
          and(
            eq(rentPayments.tenancyId, tenancies.id),
            or(
              lt(rentPayments.month, from.slice(0, 7)),
              to === null ? undefined : gt(rentPayments.month, to.slice(0, 7)),
            ),
          ),
        ),
    )

  /**
   * None of the tenancy's one-off rents is for a month outside those of
   * `from`–`to` (none: unbounded), so they stay inside their tenancy.
   */
  const rentExceptionsInside = (
    from: IsoDate | null,
    to: IsoDate | null,
  ): SQL =>
    notExists(
      db
        .select({ one: sql`1` })
        .from(tenancyRentExceptions)
        .where(
          and(
            eq(tenancyRentExceptions.tenancyId, tenancies.id),
            or(
              from === null
                ? undefined
                : lt(tenancyRentExceptions.month, `${from.slice(0, 7)}-01`),
              to === null
                ? undefined
                : gt(tenancyRentExceptions.month, `${to.slice(0, 7)}-01`),
            ),
          ),
        ),
    )

  /** No rent payment of the tenancy is for a month after `lastDay`'s. */
  const paymentsUntil = (lastDay: IsoDate): SQL =>
    notExists(
      db
        .select({ one: sql`1` })
        .from(rentPayments)
        .where(
          and(
            eq(rentPayments.tenancyId, tenancies.id),
            gt(rentPayments.month, lastDay.slice(0, 7)),
          ),
        ),
    )

  const ownTenancy = (actorId: string, propertyId: string, id: string) =>
    and(
      eq(tenancies.id, id),
      eq(tenancies.propertyId, propertyId),
      mayRecordOn(actorId, propertyId),
    )

  /**
   * The insert of a new tenancy, for the caller's atomically() batch: it
   * writes nothing unless the actor owns the flat and nothing overlaps.
   */
  function createStatement(
    actorId: string,
    propertyId: string,
    fields: TenancyFields,
    now: Date,
    ending?: Ending,
  ) {
    const id = crypto.randomUUID()
    // The last day: a recorded ending's, else the fixed term's end.
    const validTo = ending?.lastDay ?? fields.termEnd
    const statement = db
      .insert(tenancies)
      .select(
        db
          .select({
            id: sql<string>`${id}`.as('id'),
            propertyId: properties.id,
            contractType: sql<ContractType>`${fields.contractType}`.as(
              'contract_type',
            ),
            contractMade: sql<string>`${placeholderFor(fields, now)}`.as(
              'contract_made',
            ),
            contractPending: sql<boolean>`${fields.contractMade === null}`.as(
              'contract_pending',
            ),
            validFrom: sql<string>`${fields.validFrom}`.as('valid_from'),
            validTo: sql<string | null>`${validTo}`.as('valid_to'),
            termEnd: sql<string | null>`${fields.termEnd}`.as('term_end'),
            dueDay: sql<number>`${fields.dueDay}`.as('due_day'),
            noticeGivenBy: sql<NoticeGiver | null>`${
              ending?.noticeGivenBy ?? null
            }`.as('notice_given_by'),
            noticeDate: sql<string | null>`${ending?.noticeDate ?? null}`.as(
              'notice_date',
            ),
            deposit: sql<number | null>`${fields.deposit ?? null}`.as(
              'deposit',
            ),
            rentAccountIban: sql<string | null>`null`.as('rent_account_iban'),
            rentAccountHolder: sql<string | null>`null`.as(
              'rent_account_holder',
            ),
            reference: sql<string | null>`null`.as('reference'),
            createdBy: sql<string>`${actorId}`.as('created_by'),
            createdAt: sql<number>`${now.getTime()}`.as('created_at'),
            updatedAt: sql<number>`${now.getTime()}`.as('updated_at'),
          })
          .from(properties)
          .where(
            and(
              eq(properties.id, propertyId),
              mayRecordOn(actorId, propertyId),
              noOverlap(propertyId, fields.validFrom, validTo),
            ),
          ),
      )
      .returning({ id: tenancies.id })
    return { id, statement }
  }

  /** The actor owns the flat, and the tenancy is the flat's. */
  const ownsTenancy = (
    actorId: string,
    propertyId: string,
    tenancyId: string,
    ...conditions: SQL[]
  ) =>
    recordingGuard(
      db,
      actorId,
      propertyId,
      exists(
        db
          .select({ one: sql`1` })
          .from(other)
          .where(
            and(eq(other.id, tenancyId), eq(other.propertyId, propertyId)),
          ),
      ),
      ...conditions,
    )

  /** The fee is the tenancy's and the actor owns the tenancy's flat. */
  const ownsFee = (
    actorId: string,
    propertyId: string,
    tenancyId: string,
    feeId: string,
  ) =>
    ownsTenancy(
      actorId,
      propertyId,
      tenancyId,
      exists(
        db
          .select({ one: sql`1` })
          .from(tenantFees)
          .where(
            and(eq(tenantFees.id, feeId), eq(tenantFees.tenancyId, tenancyId)),
          ),
      ),
    )

  /**
   * The statements that add a tenant fee with its first amount period: the
   * period goes in only if the fee did, and the fee only if the actor owns
   * the tenancy's flat. The fee's insert tells whether it applied.
   */
  function feeStatements(fee: NewFee, feeId: string): PeriodChange {
    const { actorId, propertyId, tenancyId } = fee
    const insert = db
      .insert(tenantFees)
      .select(
        db
          .select({
            id: sql<string>`${feeId}`.as('id'),
            tenancyId: tenancies.id,
            kind: sql<ChargeKind>`${fee.kind}`.as('kind'),
            basis: sql<ChargeBasis>`${fee.basis}`.as('basis'),
            description: sql<string | null>`${fee.description}`.as(
              'description',
            ),
          })
          .from(tenancies)
          .where(
            and(
              eq(tenancies.id, tenancyId),
              ownsTenancy(actorId, propertyId, tenancyId),
            ),
          ),
      )
      .returning({ id: tenantFees.id })
    return {
      statements: [
        insert,
        ...periodWrite(
          db,
          tenantFeeSequence(
            feeId,
            ownsFee(actorId, propertyId, tenancyId, feeId),
          ),
          { value: fee.amount, from: fee.from, latestStart: null },
        ).statements,
      ],
      appliedBy: insert,
    }
  }

  const rentsOf = (tenancyId: string) => eq(tenancyRents.tenancyId, tenancyId)

  /**
   * Sets a tenancy's rent from `from`: on a period's start (`corrects`) it
   * corrects it, otherwise it closes the latest period the day before and
   * adds a new one; before the first period's start it adds a period up to
   * it. `onlyIf` joins every statement's condition.
   */
  function rentChange(write: RentWrite, onlyIf?: SQL): PeriodChange {
    const { actorId, propertyId, tenancyId } = write
    const owned = ownsTenancy(actorId, propertyId, tenancyId)
    if (write.firstStart !== undefined) {
      const fill = fillStatement(write, write.firstStart, owned, onlyIf)
      return {
        statements: [fill],
        appliedBy: fill,
      }
    }
    return periodWrite(db, tenancyRentSequence(tenancyId, owned), {
      value: write.amount,
      from: write.from,
      latestStart: write.latestStart,
      corrects: write.corrects,
      onlyIf,
      extra:
        write.index === undefined
          ? undefined
          : {
              indexMonth: sql<string>`${write.index.month}`.as('index_month'),
              indexFigure: sql<number>`${write.index.figure}`.as(
                'index_figure',
              ),
            },
    })
  }

  /**
   * Adds a period from `write.from` to the day before the first period,
   * while the first period still starts on `write.firstStart`.
   */
  function fillStatement(
    write: RentWrite,
    firstStart: IsoDate,
    owned: RecordingGuard,
    onlyIf?: SQL,
  ): BatchItem<'sqlite'> {
    const { tenancyId, amount, from } = write
    const scope = rentsOf(tenancyId)
    return db
      .insert(tenancyRents)
      .select(
        db
          .select({
            id: sql<string>`${crypto.randomUUID()}`.as('id'),
            tenancyId: tenancies.id,
            amount: sql<number>`${amount}`.as('amount'),
            validFrom: sql<string>`${from}`.as('valid_from'),
            validTo: sql<string>`${dayBefore(firstStart)}`.as('valid_to'),
            indexMonth: sql<null>`null`.as('index_month'),
            indexFigure: sql<null>`null`.as('index_figure'),
          })
          .from(tenancies)
          .where(
            and(
              eq(tenancies.id, tenancyId),
              owned,
              onlyIf,
              exists(
                db
                  .select({ one: sql`1` })
                  .from(tenancyRents)
                  .where(and(scope, eq(tenancyRents.validFrom, firstStart))),
              ),
              notExists(
                db
                  .select({ one: sql`1` })
                  .from(tenancyRents)
                  .where(and(scope, lt(tenancyRents.validFrom, firstStart))),
              ),
            ),
          ),
      )
      .returning({ id: tenancyRents.id })
  }

  return {
    /** The flat's tenancies, newest first. */
    forProperty(propertyId: string): Promise<Tenancy[]> {
      return this.forProperties([propertyId])
    },

    /** The tenancies of the flats, each flat's newest first. */
    async forProperties(propertyIds: string[]): Promise<Tenancy[]> {
      const rows = await inChunks(propertyIds, (chunk) =>
        selectWithTenants()
          .where(inArray(tenancies.propertyId, chunk))
          .orderBy(desc(tenancies.validFrom), asc(tenancyTenants.position)),
      )
      return groupTenants(rows)
    },

    /**
     * A tenancy's rent, occupants and fees, each oldest first, with its
     * one-off rent months.
     */
    async periodsOf(tenancyId: string): Promise<TenancyPeriods> {
      return (await this.periodsFor([tenancyId]))[tenancyId]
    },

    /**
     * The tenancies' rent, one-off rent months, occupants and fees by
     * tenancy id, each oldest first, with the same queries whatever their
     * number. Every tenancy given has an entry. The one place that reads a
     * tenancy's periods together.
     */
    async periodsFor(
      tenancyIds: readonly string[],
    ): Promise<Record<string, TenancyPeriods>> {
      const ids = [...tenancyIds]
      const [rents, rentExceptions, occupants, fees] = await Promise.all([
        this.rentsFor(ids),
        this.rentExceptionsFor(ids),
        this.occupantsFor(ids),
        this.feesFor(ids),
      ])
      return Object.fromEntries(
        ids.map((id) => [
          id,
          {
            rent: rents[id] ?? [],
            rentExceptions: rentExceptions[id] ?? [],
            occupants: occupants[id] ?? [],
            fees: fees[id] ?? [],
          },
        ]),
      )
    },

    /**
     * The tenancies' one-off rent months by tenancy id, oldest first
     * (openspec: tenancies, "A one-off rent for a month"). A tenancy without
     * any has no entry.
     */
    async rentExceptionsFor(
      tenancyIds: string[],
    ): Promise<ExceptionsByTenancy> {
      if (tenancyIds.length === 0) {
        return {}
      }
      const rows = await inChunks(tenancyIds, (chunk) =>
        db
          .select()
          .from(tenancyRentExceptions)
          .where(inArray(tenancyRentExceptions.tenancyId, chunk))
          .orderBy(asc(tenancyRentExceptions.month)),
      )
      const byTenancy: Record<string, MonthException[]> = {}
      for (const row of rows) {
        ;(byTenancy[row.tenancyId] ??= []).push({
          id: row.id,
          month: monthOf(row.month),
          amount: row.amount,
          note: row.note,
        })
      }
      return byTenancy
    },

    /**
     * Sets a tenancy's one-off rent for a month, replacing the one it has
     * (openspec: tenancies, "A one-off rent for a month"). The delete and the
     * insert carry the same guards, so both apply or neither: the actor owns
     * the flat, the tenancy is the flat's, it has days in the month and a
     * rent period overlaps the month. Returns whether it applied.
     */
    async setRentException(write: RentExceptionWrite): Promise<boolean> {
      const { actorId, propertyId, tenancyId } = write
      const first = `${write.month}-01`
      const last = `${write.month}-31`
      const guard = and(
        ownTenancy(actorId, propertyId, tenancyId),
        lte(tenancies.validFrom, last),
        or(isNull(tenancies.validTo), gte(tenancies.validTo, first)),
        exists(
          db
            .select({ one: sql`1` })
            .from(tenancyRents)
            .where(
              and(
                rentsOf(tenancyId),
                lte(tenancyRents.validFrom, last),
                or(
                  isNull(tenancyRents.validTo),
                  gte(tenancyRents.validTo, first),
                ),
              ),
            ),
        ),
      )
      const insert = db
        .insert(tenancyRentExceptions)
        .select(
          db
            .select({
              id: sql<string>`${crypto.randomUUID()}`.as('id'),
              tenancyId: tenancies.id,
              month: sql<string>`${first}`.as('month'),
              amount: sql<number>`${write.amount}`.as('amount'),
              note: sql<string | null>`${write.note}`.as('note'),
            })
            .from(tenancies)
            .where(guard),
        )
        .returning({ id: tenancyRentExceptions.id })
      const outcome = await atomicBatch(db, [
        db.delete(tenancyRentExceptions).where(
          and(
            eq(tenancyRentExceptions.tenancyId, tenancyId),
            eq(tenancyRentExceptions.month, first),
            exists(
              db
                .select({ one: sql`1` })
                .from(tenancies)
                .where(and(eq(tenancies.id, tenancyId), guard)),
            ),
          ),
        ),
        insert,
      ])
      return outcome.applied(insert)
    },

    /**
     * Removes a tenancy's one-off rent by id, scoped to the flat's tenancy.
     * Returns whether it applied: false for an id that isn't the tenancy's
     * or for a non-owner.
     */
    async removeRentException(remove: {
      actorId: string
      propertyId: string
      tenancyId: string
      id: string
    }): Promise<boolean> {
      const { actorId, propertyId, tenancyId } = remove
      const [removed] = await atomically(db, [
        db
          .delete(tenancyRentExceptions)
          .where(
            and(
              eq(tenancyRentExceptions.id, remove.id),
              eq(tenancyRentExceptions.tenancyId, tenancyId),
              exists(
                db
                  .select({ one: sql`1` })
                  .from(tenancies)
                  .where(ownTenancy(actorId, propertyId, tenancyId)),
              ),
            ),
          )
          .returning({ id: tenancyRentExceptions.id }),
      ])
      return removed.length > 0
    },

    /**
     * The tenancies' rent periods by tenancy id, oldest first (openspec:
     * tenancies, "The rent of a tenancy"). A tenancy without a rent has no
     * entry.
     */
    async rentsFor(
      tenancyIds: string[],
    ): Promise<Partial<Record<string, RentPeriod[]>>> {
      if (tenancyIds.length === 0) {
        return {}
      }
      const rows = await inChunks(tenancyIds, (chunk) =>
        db
          .select()
          .from(tenancyRents)
          .where(inArray(tenancyRents.tenancyId, chunk))
          .orderBy(asc(tenancyRents.validFrom)),
      )
      const rents: Partial<Record<string, RentPeriod[]>> = {}
      for (const row of rows) {
        ;(rents[row.tenancyId] ??= []).push({
          validFrom: row.validFrom,
          validTo: row.validTo,
          value: row.amount,
          ...(row.indexMonth !== null && row.indexFigure !== null
            ? { indexMonth: row.indexMonth, indexFigure: row.indexFigure }
            : {}),
        })
      }
      return rents
    },

    /**
     * The occupants of tenancies as periods, oldest first (openspec:
     * tenancies, "Occupants of a tenancy"). A tenancy without any has no
     * entry.
     */
    async occupantsFor(
      tenancyIds: string[],
    ): Promise<Partial<Record<string, Period<number>[]>>> {
      if (tenancyIds.length === 0) {
        return {}
      }
      const rows = await inChunks(tenancyIds, (chunk) =>
        db
          .select()
          .from(tenancyOccupants)
          .where(inArray(tenancyOccupants.tenancyId, chunk))
          .orderBy(asc(tenancyOccupants.validFrom)),
      )
      const occupants: Partial<Record<string, Period<number>[]>> = {}
      for (const row of rows) {
        ;(occupants[row.tenancyId] ??= []).push({
          validFrom: row.validFrom,
          validTo: row.validTo,
          value: row.persons,
        })
      }
      return occupants
    },

    /**
     * The tenant fees of tenancies with their amount periods (openspec:
     * tenancies, "Tenant fees are recorded as periods"). A tenancy without
     * fees has no entry.
     */
    async feesFor(
      tenancyIds: string[],
    ): Promise<Partial<Record<string, TenantFee[]>>> {
      if (tenancyIds.length === 0) {
        return {}
      }
      const feeRows = await inChunks(tenancyIds, (chunk) =>
        db
          .select()
          .from(tenantFees)
          .where(inArray(tenantFees.tenancyId, chunk)),
      )
      if (feeRows.length === 0) {
        return {}
      }
      const amountRows = await inChunks(
        feeRows.map((fee) => fee.id),
        (chunk) =>
          db
            .select()
            .from(tenantFeeAmounts)
            .where(inArray(tenantFeeAmounts.tenantFeeId, chunk))
            .orderBy(asc(tenantFeeAmounts.validFrom)),
      )
      const fees: Partial<Record<string, TenantFee[]>> = {}
      for (const row of feeRows) {
        ;(fees[row.tenancyId] ??= []).push({
          ...row,
          amounts: amountRows
            .filter((amount) => amount.tenantFeeId === row.id)
            .map((amount) => ({
              validFrom: amount.validFrom,
              validTo: amount.validTo,
              value: amount.amount,
            })),
        })
      }
      return fees
    },

    /**
     * Sets a tenancy's rent from `write.from` (openspec: tenancies,
     * "Changing a tenancy's rent"). False when nothing applied: the actor
     * isn't an owner, the tenancy isn't the flat's, or the latest period
     * changed since it was read.
     */
    setRent(write: RentWrite): Promise<boolean> {
      return applyPeriodChange(db, rentChange(write))
    },

    /**
     * Adds a tenant fee with its first amount period, both or neither: the
     * period goes in only if the fee did. Returns the fee's id, or null when
     * the actor isn't an owner or the tenancy isn't the flat's.
     */
    async addFee(fee: NewFee): Promise<string | null> {
      const feeId = crypto.randomUUID()
      const change = feeStatements(fee, feeId)
      const outcome = await atomicBatch(db, change.statements)
      return outcome.applied(change.appliedBy) ? feeId : null
    },

    /**
     * Gives a tenant fee a new amount from `write.from`: a new period, or a
     * correction of the latest. False when nothing applied.
     */
    setFeeAmount(write: FeeAmountWrite): Promise<boolean> {
      const { actorId, propertyId, tenancyId, feeId } = write
      return applyPeriodChange(
        db,
        periodWrite(
          db,
          tenantFeeSequence(
            feeId,
            ownsFee(actorId, propertyId, tenancyId, feeId),
          ),
          {
            value: write.amount,
            from: write.from,
            latestStart: write.latestStart,
            corrects: write.corrects,
          },
        ),
      )
    },

    /**
     * Undoes a tenant fee's latest change: deletes the latest period and
     * reopens the previous one, or removes the fee with its only period.
     * False when nothing applied.
     */
    async undoFeeChange(undo: FeeUndo): Promise<boolean> {
      const { actorId, propertyId, tenancyId, feeId, latestStart } = undo
      const owned = ownsFee(actorId, propertyId, tenancyId, feeId)
      if (undo.previousStart !== null) {
        return applyPeriodChange(
          db,
          periodUndo(db, tenantFeeSequence(feeId, owned), {
            latestStart,
            previousStart: undo.previousStart,
          }),
        )
      }
      const [removed] = await atomically(db, [
        db
          .delete(tenantFees)
          .where(
            and(
              eq(tenantFees.id, feeId),
              eq(tenantFees.tenancyId, tenancyId),
              ownsTenancy(actorId, propertyId, tenancyId),
              // Only the one period, still the latest.
              exists(
                db
                  .select({ one: sql`1` })
                  .from(tenantFeeAmounts)
                  .where(
                    and(
                      eq(tenantFeeAmounts.tenantFeeId, feeId),
                      eq(tenantFeeAmounts.validFrom, latestStart),
                    ),
                  ),
              ),
              notExists(
                db
                  .select({ one: sql`1` })
                  .from(tenantFeeAmounts)
                  .where(
                    and(
                      eq(tenantFeeAmounts.tenantFeeId, feeId),
                      ne(tenantFeeAmounts.validFrom, latestStart),
                    ),
                  ),
              ),
            ),
          )
          .returning({ id: tenantFees.id }),
      ])
      return removed.length > 0
    },

    /**
     * Sets the tenancy's occupants from `write.from`: a new period, or a
     * correction of the latest. False when nothing applied: the actor isn't
     * an owner, the tenancy isn't the flat's, or the latest period changed
     * since it was read.
     */
    setOccupants(write: OccupantsWrite): Promise<boolean> {
      const { actorId, propertyId, tenancyId } = write
      return applyPeriodChange(
        db,
        periodWrite(
          db,
          occupantsSequence(
            tenancyId,
            ownsTenancy(actorId, propertyId, tenancyId),
          ),
          {
            value: write.persons,
            from: write.from,
            latestStart: write.latestStart,
            corrects: write.corrects,
          },
        ),
      )
    },

    /**
     * Undoes the tenancy's latest occupants change: deletes the latest
     * period and reopens the previous one. False when nothing applied.
     */
    undoOccupants(undo: RentUndo): Promise<boolean> {
      const owned = ownsTenancy(undo.actorId, undo.propertyId, undo.tenancyId)
      return applyPeriodChange(
        db,
        periodUndo(db, occupantsSequence(undo.tenancyId, owned), undo),
      )
    },

    /**
     * Undoes a tenancy's latest rent change: deletes the latest period and
     * reopens the previous one. The first period is never deleted, because
     * the previous one must be there. False when nothing applied.
     */
    undoLatestRent(undo: RentUndo): Promise<boolean> {
      const owned = ownsTenancy(undo.actorId, undo.propertyId, undo.tenancyId)
      return applyPeriodChange(
        db,
        periodUndo(db, tenancyRentSequence(undo.tenancyId, owned), undo),
      )
    },

    /** The months (`YYYY-MM`) the tenancy has rent payments for. */
    async paymentMonths(tenancyId: string): Promise<string[]> {
      const rows = await db
        .selectDistinct({ month: rentPayments.month })
        .from(rentPayments)
        .where(eq(rentPayments.tenancyId, tenancyId))
        .orderBy(asc(rentPayments.month))
      return rows.map((row) => row.month)
    },

    /** A tenancy's rent account, or null when none is set. */
    async rentAccount(tenancyId: string): Promise<RentAccount | null> {
      const row = await db
        .select({
          iban: tenancies.rentAccountIban,
          holder: tenancies.rentAccountHolder,
          reference: tenancies.reference,
        })
        .from(tenancies)
        .where(eq(tenancies.id, tenancyId))
        .get()
      if (row?.iban == null || row.holder === null) {
        return null
      }
      return { iban: row.iban, holder: row.holder, reference: row.reference }
    },

    /**
     * The rent accounts of tenancies on flats Plus covers, by tenancy id; a
     * tenancy without one, or on a flat no Plus covers, has no entry, as in
     * the app. One query per chunk of ids, for the data export.
     */
    async rentAccountsFor(
      tenancyIds: string[],
    ): Promise<Partial<Record<string, RentAccount>>> {
      if (tenancyIds.length === 0) {
        return {}
      }
      const rows = await inChunks(tenancyIds, (chunk) =>
        db
          .select({
            id: tenancies.id,
            iban: tenancies.rentAccountIban,
            holder: tenancies.rentAccountHolder,
            reference: tenancies.reference,
          })
          .from(tenancies)
          .where(
            and(
              inArray(tenancies.id, chunk),
              sql`${covered(db, tenancies.propertyId)}`,
            ),
          ),
      )
      const accounts: Partial<Record<string, RentAccount>> = {}
      for (const row of rows) {
        if (row.iban !== null && row.holder !== null) {
          accounts[row.id] = {
            iban: row.iban,
            holder: row.holder,
            reference: row.reference,
          }
        }
      }
      return accounts
    },

    /**
     * The account of the flat's latest other tenancy that has one (by its
     * start), for a form to start from.
     */
    async latestRentAccount(
      propertyId: string,
      exceptTenancyId: string,
    ): Promise<{ iban: string; holder: string } | null> {
      const row = await db
        .select({
          iban: tenancies.rentAccountIban,
          holder: tenancies.rentAccountHolder,
        })
        .from(tenancies)
        .where(
          and(
            eq(tenancies.propertyId, propertyId),
            ne(tenancies.id, exceptTenancyId),
            isNotNull(tenancies.rentAccountIban),
            isNotNull(tenancies.rentAccountHolder),
          ),
        )
        .orderBy(desc(tenancies.validFrom))
        .limit(1)
        .get()
      if (row?.iban == null || row.holder === null) {
        return null
      }
      return { iban: row.iban, holder: row.holder }
    },

    /**
     * Saves the account in one statement that applies only for an owner of a
     * flat Plus covers. The tenancy keeps its reference if it has one
     * (`COALESCE`, so two saves racing agree on one); otherwise `candidate`
     * becomes it, unless the unique index refuses it: `reference_taken`, and
     * nothing is saved, so the caller draws another.
     */
    async setRentAccount(write: RentAccountWrite): Promise<RentAccountResult> {
      try {
        const rows = await db
          .update(tenancies)
          .set({
            rentAccountIban: write.iban,
            rentAccountHolder: write.holder,
            // Standard SQL: keeps a reference already given.
            reference: sql`coalesce(${tenancies.reference}, ${write.candidate})`,
            updatedAt: write.now,
          })
          .where(
            and(
              eq(tenancies.id, write.tenancyId),
              eq(tenancies.propertyId, write.propertyId),
              exists(
                db
                  .select({ one: sql`1` })
                  .from(propertyAccess)
                  .where(
                    and(
                      eq(propertyAccess.propertyId, write.propertyId),
                      eq(propertyAccess.userId, write.actorId),
                      eq(propertyAccess.role, 'owner'),
                    ),
                  ),
              ),
              covered(db, write.propertyId),
            ),
          )
          .returning({ reference: tenancies.reference })
        const reference = rows[0]?.reference
        return reference == null
          ? { result: 'not_applied' }
          : { result: 'applied', reference }
      } catch (error) {
        if (isReferenceTaken(error)) {
          return { result: 'reference_taken' }
        }
        throw error
      }
    },

    /**
     * When the tenancy was last changed, in epoch milliseconds: its version,
     * which a correction must have been made on. Read it before the tenancy,
     * so that a change between the reads refuses the correction.
     */
    async versionOf(tenancyId: string): Promise<number | undefined> {
      const rows = await db
        .select({ updatedAt: tenancies.updatedAt })
        .from(tenancies)
        .where(eq(tenancies.id, tenancyId))
      return rows[0]?.updatedAt.getTime()
    },

    /** A tenancy, or null. */
    async get(tenancyId: string): Promise<Tenancy | null> {
      const rows = await selectWithTenants()
        .where(eq(tenancies.id, tenancyId))
        .orderBy(asc(tenancyTenants.position))
      return groupTenants(rows)[0] ?? null
    },

    /**
     * The flats' tenancies that haven't ended before `on`, oldest first: the
     * running one, then those to come.
     */
    async currentFor(propertyIds: string[], on: IsoDate): Promise<Tenancy[]> {
      if (propertyIds.length === 0) {
        return []
      }
      const rows = await selectWithTenants()
        .where(
          and(
            inArray(tenancies.propertyId, propertyIds),
            or(isNull(tenancies.validTo), gte(tenancies.validTo, on)),
          ),
        )
        .orderBy(asc(tenancies.validFrom), asc(tenancyTenants.position))
      return groupTenants(rows)
    },

    /**
     * Adds a tenancy with its first rent period and its first occupants
     * period from its start, all or none: they go in only if the tenancy row
     * did. `overlaps` also covers a lost owner role.
     */
    async createWithRent(
      actorId: string,
      propertyId: string,
      fields: TenancyFields,
      /** Cents per month. */
      rent: number,
      now: Date,
      /** An ending recorded with the tenancy, for an earlier one. */
      ending?: Ending,
      /** The persons living in the flat from the start; one by default. */
      occupants = 1,
      /** Fees added from the start day, e.g. copied from the previous tenancy. */
      fees: Pick<NewFee, 'kind' | 'basis' | 'description' | 'amount'>[] = [],
    ): Promise<{ outcome: 'created'; id: string } | { outcome: 'overlaps' }> {
      const { id, statement } = createStatement(
        actorId,
        propertyId,
        fields,
        now,
        ending,
      )
      const [inserted] = await atomically(db, [
        statement,
        ...tenantInserts(id, fields.tenants, undefined),
        ...rentChange({
          actorId,
          propertyId,
          tenancyId: id,
          amount: rent,
          from: fields.validFrom,
          latestStart: null,
        }).statements,
        ...periodWrite(
          db,
          occupantsSequence(id, ownsTenancy(actorId, propertyId, id)),
          { value: occupants, from: fields.validFrom, latestStart: null },
        ).statements,
        ...fees.flatMap(
          (fee) =>
            feeStatements(
              {
                ...fee,
                actorId,
                propertyId,
                tenancyId: id,
                from: fields.validFrom,
              },
              crypto.randomUUID(),
            ).statements,
        ),
      ])
      return inserted.length > 0
        ? { outcome: 'created', id }
        : { outcome: 'overlaps' }
    },

    /** Adds a tenancy. Null when the actor isn't an owner or it overlaps. */
    async create(
      actorId: string,
      propertyId: string,
      fields: TenancyFields,
      now: Date,
    ): Promise<string | null> {
      const { id, statement } = createStatement(
        actorId,
        propertyId,
        fields,
        now,
      )
      const [inserted] = await atomically(db, [
        statement,
        ...tenantInserts(id, fields.tenants, undefined),
      ])
      return inserted[0]?.id ?? null
    },

    /**
     * Corrects a tenancy in place. `validTo` is its last day after the
     * correction, and the write applies only while the stored last day is
     * still `expectedValidTo`, so an ending recorded meanwhile isn't lost, and
     * while the tenancy is at `expectedVersion`, so a tenant added meanwhile
     * isn't either: the whole list of tenants is replaced.
     */
    async update(
      actorId: string,
      propertyId: string,
      tenancyId: string,
      fields: TenancyFields,
      change: {
        validTo: IsoDate | null
        expectedValidTo: IsoDate | null
        /** The version (`versionOf`) the correction was made on. */
        expectedVersion?: number
        /** The first rent period's move with a corrected start, or none. */
        firstRent?: { from: IsoDate; to: IsoDate } | null
        /** The first occupants period's move with a corrected start. */
        firstOccupants?: { from: IsoDate; to: IsoDate } | null
        /** Each fee's first amount period's move with a corrected start. */
        firstFees?: { feeId: string; from: IsoDate; to: IsoDate }[]
      },
      now: Date,
    ): Promise<boolean> {
      const move = change.firstRent
      const occupantsMove = change.firstOccupants
      // Only once the tenancy has its new start, i.e. the update applied.
      const hasNewStart = exists(
        db
          .select({ one: sql`1` })
          .from(other)
          .where(
            and(eq(other.id, tenancyId), eq(other.validFrom, fields.validFrom)),
          ),
      )
      // What the update needs; the tenants' statements carry it too, so all
      // apply or none.
      const conditions = and(
        ownTenancy(actorId, propertyId, tenancyId),
        change.expectedValidTo === null
          ? isNull(tenancies.validTo)
          : eq(tenancies.validTo, change.expectedValidTo),
        change.expectedVersion === undefined
          ? undefined
          : eq(tenancies.updatedAt, new Date(change.expectedVersion)),
        noOverlap(propertyId, fields.validFrom, change.validTo, tenancyId),
        paymentsInside(fields.validFrom, change.validTo),
        rentExceptionsInside(fields.validFrom, change.validTo),
      )
      const { tenants, ...details } = fields
      const tenancyUpdate = db
        .update(tenancies)
        .set({
          ...details,
          contractMade: placeholderFor(fields, now),
          contractPending: fields.contractMade === null,
          validTo: change.validTo,
          updatedAt: now,
        })
        .where(conditions)
        .returning({ id: tenancies.id })
      const outcome = await atomicBatch(db, [
        db.delete(tenancyTenants).where(
          and(
            eq(tenancyTenants.tenancyId, tenancyId),
            exists(
              db
                .select({ one: sql`1` })
                .from(tenancies)
                .where(and(eq(tenancies.id, tenancyId), conditions)),
            ),
          ),
        ),
        ...tenantInserts(tenancyId, tenants, conditions),
        tenancyUpdate,
        // Only once the tenancy has its new start, i.e. the update applied.
        ...(move
          ? [
              db
                .update(tenancyRents)
                .set({ validFrom: move.to })
                .where(
                  and(
                    rentsOf(tenancyId),
                    eq(tenancyRents.validFrom, move.from),
                    exists(
                      db
                        .select({ one: sql`1` })
                        .from(other)
                        .where(
                          and(
                            eq(other.id, tenancyId),
                            eq(other.validFrom, fields.validFrom),
                          ),
                        ),
                    ),
                  ),
                ),
            ]
          : []),
        ...(occupantsMove
          ? [
              db
                .update(tenancyOccupants)
                .set({ validFrom: occupantsMove.to })
                .where(
                  and(
                    eq(tenancyOccupants.tenancyId, tenancyId),
                    eq(tenancyOccupants.validFrom, occupantsMove.from),
                    hasNewStart,
                  ),
                ),
            ]
          : []),
        ...(change.firstFees ?? []).map((fee) =>
          db
            .update(tenantFeeAmounts)
            .set({ validFrom: fee.to })
            .where(
              and(
                eq(tenantFeeAmounts.tenantFeeId, fee.feeId),
                eq(tenantFeeAmounts.validFrom, fee.from),
                hasNewStart,
              ),
            ),
        ),
      ])
      return outcome.applied(tenancyUpdate)
    },

    /**
     * Marks a tenancy's contract made on `date`. False when the actor may not
     * record on the flat, the tenancy isn't the flat's, or its contract is
     * already made (the write applies only while it is not made).
     */
    async markContractMade(
      actorId: string,
      propertyId: string,
      tenancyId: string,
      date: IsoDate,
      now: Date,
    ): Promise<boolean> {
      const [updated] = await atomically(db, [
        db
          .update(tenancies)
          .set({ contractMade: date, contractPending: false, updatedAt: now })
          .where(
            and(
              ownTenancy(actorId, propertyId, tenancyId),
              eq(tenancies.contractPending, true),
            ),
          )
          .returning({ id: tenancies.id }),
      ])
      return updated.length > 0
    },

    /** Ends a tenancy that hasn't been ended. */
    async end(
      actorId: string,
      propertyId: string,
      tenancyId: string,
      ending: Ending,
      now: Date,
    ): Promise<boolean> {
      const [updated] = await atomically(db, [
        db
          .update(tenancies)
          .set({
            validTo: ending.lastDay,
            noticeGivenBy: ending.noticeGivenBy,
            noticeDate: ending.noticeDate,
            updatedAt: now,
          })
          .where(
            and(
              ownTenancy(actorId, propertyId, tenancyId),
              isNull(tenancies.noticeGivenBy),
              paymentsUntil(ending.lastDay),
              rentExceptionsInside(null, ending.lastDay),
            ),
          )
          .returning({ id: tenancies.id }),
      ])
      return updated.length > 0
    },

    /**
     * Corrects a recorded ending in place (openspec: tenancies, "Correcting an
     * ending"). False when the actor may not record, the tenancy has no
     * ending, its last day is no longer `expectedValidTo`, or the new last day
     * would overlap another tenancy or leave payments or one-off rents
     * outside it.
     */
    async correctEnding(
      actorId: string,
      propertyId: string,
      tenancyId: string,
      ending: Ending,
      expected: { validFrom: IsoDate; validTo: IsoDate },
      now: Date,
    ): Promise<boolean> {
      const [updated] = await atomically(db, [
        db
          .update(tenancies)
          .set({
            validTo: ending.lastDay,
            noticeGivenBy: ending.noticeGivenBy,
            noticeDate: ending.noticeDate,
            updatedAt: now,
          })
          .where(
            and(
              ownTenancy(actorId, propertyId, tenancyId),
              isNotNull(tenancies.noticeGivenBy),
              eq(tenancies.validTo, expected.validTo),
              noOverlap(
                propertyId,
                expected.validFrom,
                ending.lastDay,
                tenancyId,
              ),
              paymentsInside(expected.validFrom, ending.lastDay),
              rentExceptionsInside(expected.validFrom, ending.lastDay),
            ),
          )
          .returning({ id: tenancies.id }),
      ])
      return updated.length > 0
    },

    /**
     * Removes a tenancy added by mistake, whatever its dates. Money blocks it:
     * rent payments and a deposit return would go with it through the
     * cascade, so the statement itself refuses them. False when it is blocked,
     * isn't the flat's or the actor isn't an owner.
     */
    async removeMistaken(
      actorId: string,
      propertyId: string,
      tenancyId: string,
    ): Promise<boolean> {
      const [removed] = await atomically(db, [
        db
          .delete(tenancies)
          .where(
            and(
              ownTenancy(actorId, propertyId, tenancyId),
              notExists(
                db
                  .select({ one: sql`1` })
                  .from(rentPayments)
                  .where(eq(rentPayments.tenancyId, tenancies.id)),
              ),
              notExists(
                db
                  .select({ one: sql`1` })
                  .from(depositReturns)
                  .where(eq(depositReturns.tenancyId, tenancies.id)),
              ),
            ),
          )
          .returning({ id: tenancies.id }),
      ])
      return removed.length > 0
    },

    /**
     * Cancels an ending: the last day goes back to the fixed term's end, or
     * none. Nothing changes if that would overlap a later tenancy.
     */
    async cancelEnding(
      actorId: string,
      propertyId: string,
      tenancy: Pick<Tenancy, 'id' | 'validFrom' | 'termEnd'>,
      now: Date,
    ): Promise<boolean> {
      const [updated] = await atomically(db, [
        db
          .update(tenancies)
          .set({
            validTo: sql`${tenancies.termEnd}`,
            noticeGivenBy: null,
            noticeDate: null,
            updatedAt: now,
          })
          .where(
            and(
              ownTenancy(actorId, propertyId, tenancy.id),
              isNotNull(tenancies.noticeGivenBy),
              noOverlap(
                propertyId,
                tenancy.validFrom,
                tenancy.termEnd,
                tenancy.id,
              ),
            ),
          )
          .returning({ id: tenancies.id }),
      ])
      return updated.length > 0
    },
  }
}
export type TenancyRepository = ReturnType<typeof tenancyRepository>
