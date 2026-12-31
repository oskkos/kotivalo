// The Drizzle schema: every table, in one module so drizzle-kit and the
// platform's Drizzle client see the same set. Tables land with the features
// (OpenSpec changes) that need them; build columns with the helpers in
// ./columns.ts.
import { CHARGE_BASES, CHARGE_KINDS } from '#/lib/charges'
import { PLUS_INTERVALS } from '#/lib/plus-price'
import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  unique,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'
import {
  basisPoints,
  cents,
  id,
  instant,
  isoDate,
  tenths,
  validity,
} from './columns'

// Authentication (openspec: authentication). Better Auth's models: the
// property names are Better Auth's field names, so its Drizzle adapter maps
// them as they are; the columns are snake_case. Timestamps are instants.

export const user = sqliteTable('user', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' })
    .notNull()
    .default(false),
  image: text('image'),
  /** The user's language: 'fi', 'sv' or 'en'. */
  locale: text('locale').notNull(),
  /** The user's appearance: 'system', 'light' or 'dark'. */
  colorScheme: text('color_scheme').notNull().default('system'),
  /**
   * Whether the user gets email reminders (openspec: reminders). On until
   * they turn it off.
   */
  reminderEmails: integer('reminder_emails', { mode: 'boolean' })
    .notNull()
    .default(true),
  /**
   * Whether the user's receipts are read into the entry form (openspec:
   * receipt-reading). On until they turn it off.
   */
  receiptReading: integer('receipt_reading', { mode: 'boolean' })
    .notNull()
    .default(true),
  /**
   * The id of the newest entry of what is new the user has seen (openspec:
   * whats-new); null before they have seen any.
   */
  whatsNewSeen: text('whats_new_seen'),
  /**
   * When the user deleted their account. The row stays, anonymised, because
   * other people's records refer to it; null for a live account.
   */
  deletedAt: instant('deleted_at'),
  /**
   * The version of the terms of use the user accepted and when
   * (openspec: privacy); null until they have accepted one.
   */
  termsVersion: integer('terms_version'),
  termsAcceptedAt: instant('terms_accepted_at'),
  createdAt: instant('created_at').notNull(),
  updatedAt: instant('updated_at').notNull(),
})

export const session = sqliteTable(
  'session',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    expiresAt: instant('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (t) => [index('session_user_id_idx').on(t.userId)],
)

/** Linked sign-in methods (passwords, social providers). Unused by email codes. */
export const account = sqliteTable(
  'account',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: instant('access_token_expires_at'),
    refreshTokenExpiresAt: instant('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (t) => [index('account_user_id_idx').on(t.userId)],
)

/** One-time codes, stored hashed. */
export const verification = sqliteTable(
  'verification',
  {
    id: id(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: instant('expires_at').notNull(),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
)

/**
 * Request counters for abuse limits (platform/limits.server.ts), e.g. sign-in
 * code requests per IP address and per hashed email address.
 */
export const rateLimit = sqliteTable('rate_limit', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  windowStart: instant('window_start').notNull(),
})

// Flats (openspec: properties). A flat belongs to no one by itself: users
// reach it through property_access, one row per user and flat.

export const properties = sqliteTable('properties', {
  id: id(),
  /** E.g. "Kuusikuja 3 B 12". */
  streetAddress: text('street_address').notNull(),
  /** Five digits, as text: leading zeros. */
  postcode: text('postcode').notNull(),
  city: text('city').notNull(),
  /** 1, 2, 3 or 4, where 4 means four rooms or more. */
  roomCount: integer('room_count', { mode: 'number' }).notNull(),
  /** In tenths of m²: 485 = 48,5 m². */
  floorArea: tenths('floor_area').notNull(),
  /** The housing company's name, e.g. "As Oy Kuusikuja 3". Form 7H asks for it. */
  housingCompanyName: text('housing_company_name'),
  /** The housing company's Business ID (Y-tunnus), "2345678-0". */
  businessId: text('business_id'),
  /** The apartment number, e.g. "B 12". */
  apartmentNumber: text('apartment_number'),
  createdAt: instant('created_at').notNull(),
  updatedAt: instant('updated_at').notNull(),
})

/**
 * Roles a user can have on a flat (openspec: sharing): the `owner` added it
 * and manages who has access; a `member` accepted an invitation and can see
 * and edit the flat.
 */
export const PROPERTY_ROLES = ['owner', 'member'] as const
export type PropertyRole = (typeof PROPERTY_ROLES)[number]

export const propertyAccess = sqliteTable(
  'property_access',
  {
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role', { enum: PROPERTY_ROLES }).notNull(),
    createdAt: instant('created_at').notNull(),
    /** When this user archived the flat: hidden from their own views only. */
    archivedAt: instant('archived_at'),
    /**
     * When this user added the flat, restored it or chose it as their active
     * flat while within the free tier's flat limit. A user without Plus who
     * owns more counted flats than the limit may record only on a kept one
     * (openspec: plus; design.md decision 3). The migration that added it set
     * it for every owner row that existed.
     */
    keptActiveAt: instant('kept_active_at'),
    /**
     * When an owner gave this member the right to record on the flat; null
     * without it. Set only on a row whose role is `member`: `setRoles()`
     * clears it when the role changes (openspec: sharing; design.md
     * decision 1).
     */
    recordingGrantedAt: instant('recording_granted_at'),
  },
  (t) => [
    primaryKey({ columns: [t.propertyId, t.userId] }),
    index('property_access_user_id_idx').on(t.userId),
  ],
)

/**
 * Where a Plus subscription came from: an operator's hand, or a paid
 * subscription at the payment provider (openspec: plus-subscription).
 */
export const PLUS_SOURCES = ['manual', 'stripe'] as const

/**
 * A user has Kotivalo Plus when they have a row here; ending it deletes the
 * row. Plus covers every flat its holder owns (openspec: plus). `expiresAt` is
 * the end of a grant for a limited time, null for any other: the daily cleanup
 * deletes the row after it, so readers never compare it.
 */
export const plusSubscriptions = sqliteTable('plus_subscriptions', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  source: text('source', { enum: PLUS_SOURCES }).notNull(),
  grantedAt: instant('granted_at').notNull(),
  expiresAt: instant('expires_at'),
})

/**
 * The payment side of Kotivalo Plus, one row per user who has started a
 * purchase. `plus_subscriptions` stays the one answer to "has Plus"; the sync
 * from the payment provider writes both (openspec: plus-subscription,
 * design decision 4). The subscription columns are null until the first
 * subscription is read.
 */
export const plusBilling = sqliteTable('plus_billing', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  customerId: text('customer_id').notNull().unique(),
  subscriptionId: text('subscription_id'),
  status: text('status'),
  interval: text('interval', { enum: PLUS_INTERVALS }),
  amount: cents('amount'),
  startedAt: instant('started_at'),
  periodEnd: instant('period_end'),
  /** When it ended, or the planned end when the user has ended it. */
  endsAt: instant('ends_at'),
  withdrawnAt: instant('withdrawn_at'),
  refundedAt: instant('refunded_at'),
  /** The subscription whose order confirmation is sent, or being sent. */
  confirmedSubscriptionId: text('confirmed_subscription_id'),
  /** When the sending was claimed; null once the confirmation is sent. */
  confirmationClaimedAt: instant('confirmation_claimed_at'),
  /** When the reading behind this row started; an older reading is ignored. */
  syncedAt: instant('synced_at'),
})

/**
 * Pending invitations to a flat, by email address: the invitee may have no
 * account yet. Accepting turns one into a property_access row; accepted,
 * declined and cancelled invitations are deleted (openspec: sharing).
 */
export const propertyInvitations = sqliteTable(
  'property_invitations',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    /** Lower-cased, as accounts store it. */
    email: text('email').notNull(),
    invitedBy: text('invited_by')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: instant('created_at').notNull(),
    expiresAt: instant('expires_at').notNull(),
  },
  (t) => [
    unique('property_invitations_property_email').on(t.propertyId, t.email),
    index('property_invitations_email_idx').on(t.email),
  ],
)

/** Why ownership changed; the first period has none. */
export const OWNERSHIP_REASONS = [
  'sale',
  'gift',
  'inheritance',
  'division',
  'other',
] as const
export type OwnershipReason = (typeof OWNERSHIP_REASONS)[number]

/**
 * Who owns how much of a flat, from when (openspec: ownership). One row per
 * owner and period; a period is the rows with the same `valid_from`. A
 * change closes the open rows and adds the new split, so rows are never
 * overwritten. A 0 % share has no row: that person is a member.
 */
export const ownershipPeriods = sqliteTable(
  'ownership_periods',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** Basis points: 5000 = 50 %. A period's shares add up to 10000. */
    share: basisPoints('share').notNull(),
    ...validity(),
    /** Null for the first period, which records how the flat was acquired. */
    reason: text('reason', { enum: OWNERSHIP_REASONS }),
  },
  (t) => [
    index('ownership_periods_property_idx').on(t.propertyId, t.validFrom),
    index('ownership_periods_user_idx').on(t.userId),
  ],
)

/**
 * The monthly charges a flat has (openspec: recurring-amounts). The rent is
 * the tenancy's (tenancy_rents).
 */
export const RECURRING_AMOUNT_KINDS = [
  'maintenance_charge',
  'financing_charge',
] as const
export type RecurringAmountKind = (typeof RECURRING_AMOUNT_KINDS)[number]

/**
 * A flat's financing charges (openspec: recurring-amounts): a housing company
 * can collect several at once, e.g. one per renovation loan. Their amounts
 * are periods in recurring_amounts; the treatment is the flat's, one for all.
 */
export const financingCharges = sqliteTable(
  'financing_charges',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    /**
     * Null only for the charge each flat got when financing charges became
     * several; the UI shows it as the term's word in the user's language.
     */
    name: text('name'),
  },
  (t) => [index('financing_charges_property_idx').on(t.propertyId)],
)

/**
 * Charges over time (openspec: recurring-amounts). One row per sequence
 * and period: the maintenance charge, or one financing charge
 * (`financing_charge_id`, set on every financing_charge row). Every period
 * starts on the first of a month. A change closes the open row the day
 * before and adds the next, so rows are never overwritten. Monthly amounts
 * are computed from these rows, never stored.
 */
export const recurringAmounts = sqliteTable(
  'recurring_amounts',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: RECURRING_AMOUNT_KINDS }).notNull(),
    /** The financing charge a financing_charge row belongs to; else null. */
    financingChargeId: text('financing_charge_id').references(
      () => financingCharges.id,
      { onDelete: 'cascade' },
    ),
    /** Per month, in cents. */
    amount: cents('amount').notNull(),
    ...validity(),
  },
  (t) => [
    index('recurring_amounts_property_idx').on(
      t.propertyId,
      t.kind,
      t.validFrom,
    ),
    index('recurring_amounts_financing_charge_idx').on(
      t.financingChargeId,
      t.validFrom,
    ),
  ],
)

/**
 * A one-off amount for one month of a flat's maintenance charge or of one
 * financing charge (openspec: recurring-amounts, "A one-off charge for a
 * month"). It replaces the periods' amount for that month and leaves the
 * periods untouched. `month` is the month's first day. `financing_charge_id`
 * is set exactly when the kind is `financing_charge`, as in recurring_amounts;
 * SQLite treats NULLs as distinct, so each sequence has its own partial
 * unique index.
 */
export const recurringAmountExceptions = sqliteTable(
  'recurring_amount_exceptions',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: RECURRING_AMOUNT_KINDS }).notNull(),
    financingChargeId: text('financing_charge_id').references(
      () => financingCharges.id,
      { onDelete: 'cascade' },
    ),
    /** The month's first day. */
    month: isoDate('month').notNull(),
    /** The month's amount, in cents. */
    amount: cents('amount').notNull(),
    note: text('note'),
  },
  (t) => [
    uniqueIndex('recurring_amount_exceptions_maintenance_idx')
      .on(t.propertyId, t.month)
      .where(sql`${t.kind} = 'maintenance_charge'`),
    uniqueIndex('recurring_amount_exceptions_financing_idx')
      .on(t.financingChargeId, t.month)
      .where(sql`${t.financingChargeId} is not null`),
  ],
)

/** How the housing company books a flat's financing charge. */
export const FINANCING_TREATMENTS = [
  'income_recognised',
  'capitalised',
] as const
export type FinancingTreatment = (typeof FINANCING_TREATMENTS)[number]

/**
 * The financing charge's treatment over time (openspec: recurring-amounts):
 * income-recognised charges are deductible, capitalised ones add to the
 * acquisition cost. Periods like recurring_amounts.
 */
export const financingTreatments = sqliteTable(
  'financing_treatments',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    treatment: text('treatment', { enum: FINANCING_TREATMENTS }).notNull(),
    ...validity(),
  },
  (t) => [
    index('financing_treatments_property_idx').on(t.propertyId, t.validFrom),
  ],
)

/** Whether an entry is money in or out (openspec: transactions). */
export const TRANSACTION_TYPES = ['income', 'expense'] as const
export type TransactionType = (typeof TRANSACTION_TYPES)[number]

/**
 * Entry categories (openspec: transactions). Each belongs to one type and
 * decides the form 7H row; the mapping is in features/transactions/
 * categories.ts. The codes describe the cost, not the row, so a row change
 * needs no migration.
 */
export const TRANSACTION_CATEGORIES = [
  'tenant_water_charge',
  'other_income',
  'annual_repair',
  'improvement',
  'water_charge',
  'insurance',
  'other_expense',
] as const
export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number]

/**
 * How an improvement is deducted (openspec: transactions): in equal tenths
 * over ten tax years at the owner's request, or added to the acquisition
 * cost. Set only for the category improvement.
 */
export const IMPROVEMENT_DEDUCTIONS = ['ten_year', 'acquisition_cost'] as const
export type ImprovementDeduction = (typeof IMPROVEMENT_DEDUCTIONS)[number]

/**
 * Logged income and expenses of a flat (openspec: transactions). Plain rows,
 * edited and deleted in place; rent and the monthly charges are periods in
 * recurring_amounts, never entries. The amount is positive; the type gives
 * the sign.
 */
export const transactions = sqliteTable(
  'transactions',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    type: text('type', { enum: TRANSACTION_TYPES }).notNull(),
    category: text('category', { enum: TRANSACTION_CATEGORIES }).notNull(),
    /** Positive, in cents. */
    amount: cents('amount').notNull(),
    date: isoDate('date').notNull(),
    note: text('note'),
    /**
     * The deduction choice of an improvement, null for other categories.
     * Read a null improvement as ten_year (features/transactions/deduction.ts).
     */
    improvementDeduction: text('improvement_deduction', {
      enum: IMPROVEMENT_DEDUCTIONS,
    }),
    /** Who logged it; kept when another owner edits it. */
    createdBy: text('created_by')
      .notNull()
      .references(() => user.id),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (t) => [index('transactions_property_date_idx').on(t.propertyId, t.date)],
)

/**
 * An entry's receipt (openspec: transactions): the file is in FileStorage
 * under `key`, generated by newFileKey(); D1 keeps the metadata. One per
 * entry. `uploadedBy` counts the file against that user's storage quota.
 */
export const receipts = sqliteTable(
  'receipts',
  {
    id: id(),
    transactionId: text('transaction_id')
      .notNull()
      .unique()
      .references(() => transactions.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    contentType: text('content_type').notNull(),
    /** In bytes. */
    size: integer('size', { mode: 'number' }).notNull(),
    /** The name the browser gave, shown and used for downloads only. */
    filename: text('filename').notNull(),
    uploadedBy: text('uploaded_by')
      .notNull()
      .references(() => user.id),
    createdAt: instant('created_at').notNull(),
  },
  (t) => [index('receipts_uploaded_by_idx').on(t.uploadedBy)],
)

/** A tenancy's contract (openspec: tenancies). */
export const CONTRACT_TYPES = ['open_ended', 'fixed_term'] as const
export type ContractType = (typeof CONTRACT_TYPES)[number]

/**
 * How a tenancy was ended (openspec: tenancies): by the tenant's or the
 * landlord's notice, by agreement, with a court's permission (a fixed term
 * ended early), or on another legal ground such as rescission or an
 * estate's notice, which has no notice period the app checks.
 */
export const NOTICE_GIVERS = [
  'tenant',
  'landlord',
  'agreed',
  'court',
  'other',
] as const
export type NoticeGiver = (typeof NOTICE_GIVERS)[number]

/**
 * A flat's tenancies (openspec: tenancies), each a period: `valid_to` is the
 * last day (the fixed term's end, or the last rent day once ended), null
 * while an open-ended tenancy runs. `term_end` keeps a fixed term's end so
 * that cancelling an early ending restores it. A flat's tenancies never
 * overlap. The tenant's details are a third party's personal data: never
 * logged.
 */
export const tenancies = sqliteTable(
  'tenancies',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    contractType: text('contract_type', { enum: CONTRACT_TYPES }).notNull(),
    /**
     * Decides the landlord's notice period (CONCEPT.md §4.2). While
     * `contract_pending` is set it holds a placeholder (the day the state was
     * stored) that no one is shown: only the tenancy repository reads it, and
     * it reads as no date (openspec: add-contract-not-yet-made).
     */
    contractMade: isoDate('contract_made').notNull(),
    /** The contract isn't made yet; existing rows are made (default false). */
    contractPending: integer('contract_pending', { mode: 'boolean' })
      .notNull()
      .default(false),
    ...validity(),
    /** A fixed term's end; null for an open-ended tenancy. */
    termEnd: isoDate('term_end'),
    /** Day of the month, 1–31; the month's last day in shorter months. */
    dueDay: integer('due_day', { mode: 'number' }).notNull(),
    noticeGivenBy: text('notice_given_by', { enum: NOTICE_GIVERS }),
    /** The date notice was received, or the ending agreed or permitted. */
    noticeDate: isoDate('notice_date'),
    /** The deposit in cents (openspec: deposits); null when none is set. */
    deposit: cents('deposit'),
    /** The Finnish IBAN the rent is paid to, `FI` and 16 digits (openspec: rent-invoices). */
    rentAccountIban: text('rent_account_iban'),
    /** The name of the account's holder, shown as the payee. */
    rentAccountHolder: text('rent_account_holder'),
    /** The creditor reference (9 digits), given with the account and never changed. */
    reference: text('reference'),
    createdBy: text('created_by')
      .notNull()
      .references(() => user.id),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (t) => [
    index('tenancies_property_idx').on(t.propertyId, t.validFrom),
    uniqueIndex('tenancies_reference_idx').on(t.reference),
  ],
)

/**
 * The return of a tenancy's deposit (openspec: deposits), one per tenancy.
 * The amount returned is computed: the deposit less the two amounts kept.
 * The rent kept is also recorded as rent payments linked to the return
 * (`rent_payments.deposit_return_id`).
 */
export const depositReturns = sqliteTable('deposit_returns', {
  id: id(),
  tenancyId: text('tenancy_id')
    .notNull()
    .unique()
    .references(() => tenancies.id, { onDelete: 'cascade' }),
  returnedOn: isoDate('returned_on').notNull(),
  /** Kept for unpaid rent, in cents. */
  rentKept: cents('rent_kept').notNull(),
  /** Kept for damage and cleaning, in cents. */
  damageKept: cents('damage_kept').notNull(),
  note: text('note'),
  createdBy: text('created_by')
    .notNull()
    .references(() => user.id),
  createdAt: instant('created_at').notNull(),
  updatedAt: instant('updated_at').notNull(),
})

/**
 * A tenancy's rent over time (openspec: tenancies, "The rent of a tenancy").
 * The first period starts on the tenancy's start day, later ones on the
 * first of a month. A change closes the open row the day before and adds
 * the next; the latest row stays open, bounded by the tenancy's own dates.
 */
export const tenancyRents = sqliteTable(
  'tenancy_rents',
  {
    id: id(),
    tenancyId: text('tenancy_id')
      .notNull()
      .references(() => tenancies.id, { onDelete: 'cascade' }),
    /** Per month, in cents. */
    amount: cents('amount').notNull(),
    ...validity(),
    /**
     * The month (its first day) and the cost-of-living index figure the
     * increase that started this period used (openspec: rent-increases, "The
     * index figure an increase used"); null for any other period.
     */
    indexMonth: isoDate('index_month'),
    indexFigure: integer('index_figure', { mode: 'number' }),
  },
  (t) => [index('tenancy_rents_tenancy_idx').on(t.tenancyId, t.validFrom)],
)

/** How a tenancy's rent increase is worked out (openspec: rent-increases). */
export const INCREASE_METHODS = ['index', 'percentage', 'other'] as const
export type IncreaseMethod = (typeof INCREASE_METHODS)[number]

/**
 * What a tenancy's lease says about rent increases (openspec:
 * rent-increases, "A tenancy's rent increase terms"), one row per tenancy.
 * The terms are a record of the lease, not a value in force over time:
 * editing overwrites the row, and no stored rent changes with it. The values
 * of the other methods are null.
 */
export const rentIncreaseTerms = sqliteTable(
  'rent_increase_terms',
  {
    id: id(),
    tenancyId: text('tenancy_id')
      .notNull()
      .unique()
      .references(() => tenancies.id, { onDelete: 'cascade' }),
    /** 1–12: an increase takes effect on the month's first day. */
    reviewMonth: integer('review_month', { mode: 'number' }).notNull(),
    /** The first year the terms apply. */
    firstYear: integer('first_year', { mode: 'number' }).notNull(),
    method: text('method', { enum: INCREASE_METHODS }).notNull(),
    /** A percentage a year; only for `percentage`. */
    percentage: basisPoints('percentage'),
    /** The lease's reference month (its first day); only for `index`. */
    referenceMonth: isoDate('reference_month'),
    /** The index's point figure in the reference month; only for `index`. */
    referenceFigure: integer('reference_figure', { mode: 'number' }),
    /** The rent the increase is counted from, in cents; only for `index`. */
    referenceRent: cents('reference_rent'),
    createdBy: text('created_by')
      .notNull()
      .references(() => user.id),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (t) => [
    check(
      'rent_increase_terms_method_values',
      sql`(${t.method} = 'index' and ${t.referenceMonth} is not null and ${t.referenceFigure} is not null and ${t.referenceRent} is not null and ${t.percentage} is null)
        or (${t.method} = 'percentage' and ${t.percentage} is not null and ${t.referenceMonth} is null and ${t.referenceFigure} is null and ${t.referenceRent} is null)
        or (${t.method} = 'other' and ${t.percentage} is null and ${t.referenceMonth} is null and ${t.referenceFigure} is null and ${t.referenceRent} is null)`,
    ),
  ],
)

/** The series of index figures kept (openspec: rent-increases). */
export const INDEX_SERIES = ['cost_of_living_1951'] as const
export type IndexSeries = (typeof INDEX_SERIES)[number]

/**
 * The monthly point figures read from Statistics Finland (openspec:
 * rent-increases, "Cost-of-living index figures"), kept so that a form
 * doesn't wait on the service. Public statistics, not a flat's data: no
 * cascade, not exported. `month` is the month's first day.
 */
export const indexFigures = sqliteTable(
  'index_figures',
  {
    series: text('series', { enum: INDEX_SERIES }).notNull(),
    month: isoDate('month').notNull(),
    figure: integer('figure', { mode: 'number' }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.series, t.month] })],
)

/**
 * A one-off rent for one month of a tenancy (openspec: tenancies, "A one-off
 * rent for a month"): it replaces the rent periods' amount for that month
 * and leaves the periods untouched. `month` is the month's first day.
 */
export const tenancyRentExceptions = sqliteTable(
  'tenancy_rent_exceptions',
  {
    id: id(),
    tenancyId: text('tenancy_id')
      .notNull()
      .references(() => tenancies.id, { onDelete: 'cascade' }),
    /** The month's first day. */
    month: isoDate('month').notNull(),
    /** The month's rent, in cents. */
    amount: cents('amount').notNull(),
    note: text('note'),
  },
  (t) => [
    uniqueIndex('tenancy_rent_exceptions_month_idx').on(t.tenancyId, t.month),
  ],
)

/**
 * The kinds of a flat's document (openspec: documents), in the order the
 * documents page groups them.
 */
export const DOCUMENT_KINDS = ['lease', 'housing_company', 'other'] as const
export type DocumentKind = (typeof DOCUMENT_KINDS)[number]

/**
 * What a housing company paper is, in the order the documents page groups
 * them (openspec: documents). Set by the user or, when empty, filled in once
 * by the reading; only a `housing_company` document has one.
 */
export const DOCUMENT_CATEGORIES = [
  'charges',
  'notice',
  'meeting_invitation',
  'minutes',
  'financial_statement',
] as const
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number]

/**
 * A file kept with a flat (openspec: documents): the file is in FileStorage
 * under `key`, generated by newFileKey(); D1 keeps the metadata.
 * `tenancyId` is set only for a lease, and cleared when its tenancy is
 * removed, so the paper stays with the flat. `uploadedBy` counts the file
 * against that user's storage quota, together with receipts.
 */
export const propertyDocuments = sqliteTable(
  'property_documents',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    tenancyId: text('tenancy_id').references(() => tenancies.id, {
      onDelete: 'set null',
    }),
    kind: text('kind', { enum: DOCUMENT_KINDS }).notNull(),
    /** Only for the kind `housing_company`; null otherwise or when unknown. */
    category: text('category', { enum: DOCUMENT_CATEGORIES }),
    name: text('name').notNull(),
    date: isoDate('date').notNull(),
    key: text('key').notNull(),
    contentType: text('content_type').notNull(),
    /** In bytes. */
    size: integer('size', { mode: 'number' }).notNull(),
    /** The name the browser gave, shown and used for downloads only. */
    filename: text('filename').notNull(),
    uploadedBy: text('uploaded_by')
      .notNull()
      .references(() => user.id),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (t) => [
    index('property_documents_property_date_idx').on(t.propertyId, t.date),
    index('property_documents_uploaded_by_idx').on(t.uploadedBy),
  ],
)

// What a monthly charge or fee is for, and how its amount is counted: in
// lib/, so the browser's forms don't need the schema.
export { CHARGE_BASES, CHARGE_KINDS }
export type { ChargeBasis, ChargeKind } from '#/lib/charges'

/**
 * A usage charge the housing company bills the flat's owners monthly
 * (openspec: usage-charges). `description` is set only for the kind `other`.
 * Its amounts are periods in usage_charge_amounts.
 */
export const usageCharges = sqliteTable(
  'usage_charges',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: CHARGE_KINDS }).notNull(),
    basis: text('basis', { enum: CHARGE_BASES }).notNull(),
    description: text('description'),
  },
  (t) => [index('usage_charges_property_idx').on(t.propertyId)],
)

/**
 * A usage charge's amount over time, per month or per occupant per month.
 * Periods like recurring_amounts: from the first of a month, the latest open.
 */
export const usageChargeAmounts = sqliteTable(
  'usage_charge_amounts',
  {
    id: id(),
    usageChargeId: text('usage_charge_id')
      .notNull()
      .references(() => usageCharges.id, { onDelete: 'cascade' }),
    amount: cents('amount').notNull(),
    ...validity(),
  },
  (t) => [
    index('usage_charge_amounts_charge_idx').on(t.usageChargeId, t.validFrom),
  ],
)

/**
 * A one-off amount for one month of a usage charge (openspec: usage-charges,
 * "A one-off usage charge for a month"). It replaces the month's computed
 * amount, the whole month's also for a per-occupant charge, and leaves the
 * periods untouched. `month` is the month's first day. The flat is reached
 * through the usage charge, so deleting either cascades.
 */
export const usageChargeExceptions = sqliteTable(
  'usage_charge_exceptions',
  {
    id: id(),
    usageChargeId: text('usage_charge_id')
      .notNull()
      .references(() => usageCharges.id, { onDelete: 'cascade' }),
    /** The month's first day. */
    month: isoDate('month').notNull(),
    /** The whole month's amount, in cents. */
    amount: cents('amount').notNull(),
    note: text('note'),
  },
  (t) => [
    uniqueIndex('usage_charge_exceptions_charge_month_idx').on(
      t.usageChargeId,
      t.month,
    ),
  ],
)

/**
 * A charge invoice's reading (openspec: charge-invoice-reading): the checked
 * answer of the provider for a `housing_company` document, read once. `reading`
 * is JSON, parsed and written only in TypeScript (`stored-reading.ts`), with
 * the user's corrections once `reviewed_at` is set. A row exists only after a
 * successful reading, so a failure leaves the document unread.
 */
export const chargeInvoiceReadings = sqliteTable('charge_invoice_readings', {
  documentId: text('document_id')
    .primaryKey()
    .references(() => propertyDocuments.id, { onDelete: 'cascade' }),
  reading: text('reading').notNull(),
  /** The pages the provider counted. */
  pages: integer('pages', { mode: 'number' }).notNull(),
  /** The pages the reading asked for; null for one read before this column. */
  pagesAsked: integer('pages_asked', { mode: 'number' }),
  model: text('model').notNull(),
  readAt: instant('read_at').notNull(),
  /** Set when the correction page is saved. */
  reviewedAt: instant('reviewed_at'),
  updatedAt: instant('updated_at').notNull(),
})

/**
 * The charge a printed name on a charge invoice stands for, remembered when
 * an invoice is accepted, so the next invoice's line finds it. `name` is the
 * normalised printed name. Exactly one of the two charge ids is set; deleting
 * the charge deletes the memory.
 */
export const chargeInvoiceNames = sqliteTable(
  'charge_invoice_names',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    financingChargeId: text('financing_charge_id').references(
      () => financingCharges.id,
      { onDelete: 'cascade' },
    ),
    usageChargeId: text('usage_charge_id').references(() => usageCharges.id, {
      onDelete: 'cascade',
    }),
  },
  (t) => [
    uniqueIndex('charge_invoice_names_property_name_idx').on(
      t.propertyId,
      t.name,
    ),
    check(
      'charge_invoice_names_one_charge',
      sql`(${t.financingChargeId} is null) <> (${t.usageChargeId} is null)`,
    ),
  ],
)

/**
 * The number of persons living in the flat during a tenancy, as periods
 * (openspec: tenancies, "Occupants of a tenancy"). The first starts on the
 * tenancy's start day, changes on the first of a month.
 */
export const tenancyOccupants = sqliteTable(
  'tenancy_occupants',
  {
    id: id(),
    tenancyId: text('tenancy_id')
      .notNull()
      .references(() => tenancies.id, { onDelete: 'cascade' }),
    persons: integer('persons', { mode: 'number' }).notNull(),
    ...validity(),
  },
  (t) => [index('tenancy_occupants_tenancy_idx').on(t.tenancyId, t.validFrom)],
)

/**
 * The tenants of a tenancy (openspec: tenancies, "The tenants of a
 * tenancy"), in the order they were added: `position` 0 is the first. The
 * same for the whole tenancy, so a tenant has no dates. They are a third
 * party's personal data: never logged.
 */
export const tenancyTenants = sqliteTable(
  'tenancy_tenants',
  {
    id: id(),
    tenancyId: text('tenancy_id')
      .notNull()
      .references(() => tenancies.id, { onDelete: 'cascade' }),
    position: integer('position', { mode: 'number' }).notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name'),
    phone: text('phone'),
    email: text('email'),
  },
  (t) => [
    uniqueIndex('tenancy_tenants_position_idx').on(t.tenancyId, t.position),
  ],
)

/**
 * A fee the tenant pays the owner on top of the rent (openspec: tenancies,
 * "Tenant fees"). Not linked to the usage charges. Amounts are periods in
 * tenant_fee_amounts inside the tenancy.
 */
export const tenantFees = sqliteTable(
  'tenant_fees',
  {
    id: id(),
    tenancyId: text('tenancy_id')
      .notNull()
      .references(() => tenancies.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: CHARGE_KINDS }).notNull(),
    basis: text('basis', { enum: CHARGE_BASES }).notNull(),
    description: text('description'),
  },
  (t) => [index('tenant_fees_tenancy_idx').on(t.tenancyId)],
)

/** A tenant fee's amount over time, per month or per occupant per month. */
export const tenantFeeAmounts = sqliteTable(
  'tenant_fee_amounts',
  {
    id: id(),
    tenantFeeId: text('tenant_fee_id')
      .notNull()
      .references(() => tenantFees.id, { onDelete: 'cascade' }),
    amount: cents('amount').notNull(),
    ...validity(),
  },
  (t) => [index('tenant_fee_amounts_fee_idx').on(t.tenantFeeId, t.validFrom)],
)

/**
 * Rent received for a month of a tenancy (openspec: rent-payments). `month`
 * (`YYYY-MM`) is the rent's month, `paid_on` the day it was received, which
 * decides its tax year. A month may have several payments. Never edited: a
 * wrong one is deleted and recorded again. Payments stay inside their
 * tenancy's months; text comparison of `month` orders it correctly.
 */
export const rentPayments = sqliteTable(
  'rent_payments',
  {
    id: id(),
    tenancyId: text('tenancy_id')
      .notNull()
      .references(() => tenancies.id, { onDelete: 'cascade' }),
    month: text('month').notNull(),
    /** Positive, in cents. */
    amount: cents('amount').notNull(),
    paidOn: isoDate('paid_on').notNull(),
    /** Set when the rent was kept from the deposit (openspec: deposits). */
    depositReturnId: text('deposit_return_id').references(
      () => depositReturns.id,
      { onDelete: 'cascade' },
    ),
    createdBy: text('created_by')
      .notNull()
      .references(() => user.id),
    createdAt: instant('created_at').notNull(),
  },
  (t) => [index('rent_payments_tenancy_month_idx').on(t.tenancyId, t.month)],
)

/** The kinds of email reminder (openspec: reminders). */
export const REMINDER_KINDS = [
  'rent_late',
  'tenancy_ending',
  'deposit_return',
  'tax_season',
] as const
export type ReminderKind = (typeof REMINDER_KINDS)[number]

/** The channels a reminder goes through; each keeps its own record. */
export const REMINDER_CHANNELS = ['email', 'push'] as const
export type ReminderChannel = (typeof REMINDER_CHANNELS)[number]

/**
 * The reminders sent to a user, so none is sent twice (openspec: reminders,
 * "The record of sent reminders"). The subject says what it was about, e.g.
 * `<tenancyId>:<YYYY-MM>` for a month's rent. Rows older than 60 days are
 * deleted by the daily run; a flat's rows go with the flat. The user row is
 * only anonymised, so account deletion deletes the rows explicitly.
 */
export const sentReminders = sqliteTable(
  'sent_reminders',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    channel: text('channel', { enum: REMINDER_CHANNELS })
      .notNull()
      .default('email'),
    kind: text('kind', { enum: REMINDER_KINDS }).notNull(),
    subject: text('subject').notNull(),
    firstSentOn: isoDate('first_sent_on').notNull(),
    repeatedOn: isoDate('repeated_on'),
  },
  (t) => [
    uniqueIndex('sent_reminders_unique_idx').on(
      t.userId,
      t.channel,
      t.kind,
      t.subject,
    ),
    index('sent_reminders_property_idx').on(t.propertyId),
  ],
)

/**
 * A change to a flat's shared data, kept 90 days on flats that Plus covers
 * (openspec: change-history). Only ids and the kind: the amounts and names
 * are read from the current data when the history is shown. `kind` is the
 * change's log event (`transaction.created`); `subject_id` is the record the
 * change's page shows and is no foreign key, as the record may be deleted
 * while its changes stay. A flat's rows go with the flat; a deleted account
 * is only anonymised, so `actor_id` has no cascade.
 */
export const propertyChanges = sqliteTable(
  'property_changes',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    actorId: text('actor_id')
      .notNull()
      .references(() => user.id),
    kind: text('kind').notNull(),
    subjectId: text('subject_id'),
    createdAt: instant('created_at').notNull(),
  },
  (t) => [
    index('property_changes_property_idx').on(t.propertyId, t.createdAt),
    index('property_changes_created_idx').on(t.createdAt),
  ],
)

/**
 * A browser's Web Push subscription, one row a device that has push reminders
 * on (openspec: reminders, "Turning push reminders on for a device"). The
 * endpoint and keys are capabilities to send to the device: never logged and
 * never sent back to the browser. A user has at most 5; an endpoint that
 * another account saves moves to it.
 */
export const pushSubscriptions = sqliteTable(
  'push_subscriptions',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull().unique(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    createdAt: instant('created_at').notNull(),
  },
  (t) => [index('push_subscriptions_user_idx').on(t.userId)],
)

export const BUILDING_CONTACT_KINDS = [
  'maintenance',
  'property_manager',
  'other',
] as const
export type BuildingContactKind = (typeof BUILDING_CONTACT_KINDS)[number]

/**
 * Who to reach about a flat's building: the maintenance company, the
 * property manager or another contact (openspec: building-info). Each flat is
 * filled in on its own, with nothing shared between flats. No validity
 * periods: no calculation reads these values, so a change replaces the old
 * one. The kind decides which details are kept (`contact-fields.ts`); a link
 * is stored only after `parseLink()`, because it becomes an `href`.
 */
export const buildingContacts = sqliteTable(
  'building_contacts',
  {
    id: id(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: BUILDING_CONTACT_KINDS }).notNull(),
    name: text('name'),
    phone: text('phone'),
    onCallPhone: text('on_call_phone'),
    email: text('email'),
    websiteUrl: text('website_url'),
    faultReportUrl: text('fault_report_url'),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (t) => [index('building_contacts_property_idx').on(t.propertyId)],
)

/**
 * A flat's short notes about its building, one row a flat written with one
 * upsert (openspec: building-info). A missing text is null.
 */
export const buildingNotes = sqliteTable('building_notes', {
  propertyId: text('property_id')
    .primaryKey()
    .references(() => properties.id, { onDelete: 'cascade' }),
  sauna: text('sauna'),
  laundry: text('laundry'),
  waste: text('waste'),
  parking: text('parking'),
  other: text('other'),
  updatedAt: instant('updated_at').notNull(),
})
