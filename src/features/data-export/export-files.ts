// The data export's files, as pure functions of `ExportData` (openspec:
// data-export): the spreadsheets and their columns, the path of every receipt
// and document in the ZIP, and the text file. Words come from the app's own
// messages, rendered with the user's language.
import { isChangeKind } from '#/features/change-history/kinds'
import { changeText } from '#/features/change-history/texts'
import { dayTimeInFinland, isoDateInFinland } from '#/lib/dates'
import { personName } from '#/lib/person-name'
import { m } from '#/paraglide/messages.js'
import {
  csvTable,
  count,
  euros,
  percent,
  tenths,
  type CsvCell,
  type CsvLocale,
} from './csv'
import type {
  ExportData,
  ExportFlat,
  ExportRole,
  ExportTenancy,
} from './export-data'
import type { ImprovementDeduction } from '#/server/db/schema'
import { tenantNames } from '#/lib/tenant-names'

type Locale = CsvLocale

const opts = (locale: Locale) => ({ locale })

/** A spreadsheet: its file name and text. */
export interface ExportSheet {
  name: string
  text: string
}

const YES_NO = (value: boolean, locale: Locale) =>
  value
    ? m.data_export_yes({}, opts(locale))
    : m.data_export_no({}, opts(locale))

const ROLE_TEXT: Record<ExportRole, (locale: Locale) => string> = {
  owner: (l) => m.data_export_role_owner({}, opts(l)),
  member: (l) => m.data_export_role_member({}, opts(l)),
  member_recording: (l) => m.data_export_role_member_recording({}, opts(l)),
  former: (l) => m.data_export_role_former({}, opts(l)),
}

const CONTRACT_TEXT = {
  open_ended: (l: Locale) => m.tenancy_contract_open_ended({}, opts(l)),
  fixed_term: (l: Locale) => m.tenancy_contract_fixed_term({}, opts(l)),
}

const METHOD_TEXT = {
  index: (l: Locale) => m.rent_increase_method_index({}, opts(l)),
  percentage: (l: Locale) => m.rent_increase_method_percentage({}, opts(l)),
  other: (l: Locale) => m.rent_increase_method_other({}, opts(l)),
}

const NOTICE_TEXT = {
  tenant: (l: Locale) => m.tenancy_by_tenant({}, opts(l)),
  landlord: (l: Locale) => m.tenancy_by_landlord({}, opts(l)),
  agreed: (l: Locale) => m.tenancy_by_agreed({}, opts(l)),
  court: (l: Locale) => m.tenancy_by_court({}, opts(l)),
  other: (l: Locale) => m.tenancy_by_other({}, opts(l)),
}

const REASON_TEXT = {
  sale: (l: Locale) => m.ownership_reason_sale({}, opts(l)),
  gift: (l: Locale) => m.ownership_reason_gift({}, opts(l)),
  inheritance: (l: Locale) => m.ownership_reason_inheritance({}, opts(l)),
  division: (l: Locale) => m.ownership_reason_division({}, opts(l)),
  other: (l: Locale) => m.ownership_reason_other({}, opts(l)),
}

const KIND_TEXT = {
  water: (l: Locale) => m.charge_kind_water({}, opts(l)),
  parking: (l: Locale) => m.charge_kind_parking({}, opts(l)),
  sauna: (l: Locale) => m.charge_kind_sauna({}, opts(l)),
  other: (l: Locale) => m.charge_kind_other({}, opts(l)),
}

const BASIS_TEXT = {
  fixed: (l: Locale) => m.charge_basis_fixed({}, opts(l)),
  per_occupant: (l: Locale) => m.charge_basis_per_occupant({}, opts(l)),
}

const TREATMENT_TEXT = {
  capitalised: (l: Locale) => m.amounts_treatment_capitalised({}, opts(l)),
  income_recognised: (l: Locale) =>
    m.amounts_treatment_income_recognised({}, opts(l)),
}

const TYPE_TEXT = {
  income: (l: Locale) => m.transactions_type_income({}, opts(l)),
  expense: (l: Locale) => m.transactions_type_expense({}, opts(l)),
}

const CATEGORY_TEXT = {
  tenant_water_charge: (l: Locale) =>
    m.transactions_category_tenant_water_charge({}, opts(l)),
  other_income: (l: Locale) =>
    m.transactions_category_other_income({}, opts(l)),
  annual_repair: (l: Locale) =>
    m.transactions_category_annual_repair({}, opts(l)),
  improvement: (l: Locale) => m.transactions_category_improvement({}, opts(l)),
  water_charge: (l: Locale) =>
    m.transactions_category_water_charge({}, opts(l)),
  insurance: (l: Locale) => m.transactions_category_insurance({}, opts(l)),
  other_expense: (l: Locale) =>
    m.transactions_category_other_expense({}, opts(l)),
}

/** An improvement's deduction choice, as the entry form names it. */
const DEDUCTION_TEXT: Record<ImprovementDeduction, (l: Locale) => string> = {
  ten_year: (l: Locale) => m.transactions_deduction_ten_year({}, opts(l)),
  acquisition_cost: (l: Locale) =>
    m.transactions_deduction_acquisition_cost({}, opts(l)),
}

const DOCUMENT_TEXT = {
  lease: (l: Locale) => m.documents_kind_lease({}, opts(l)),
  housing_company: (l: Locale) => m.documents_kind_housing_company({}, opts(l)),
  other: (l: Locale) => m.documents_kind_other({}, opts(l)),
}

const DOCUMENT_CATEGORY_TEXT = {
  charges: (l: Locale) => m.documents_category_charges({}, opts(l)),
  notice: (l: Locale) => m.documents_category_notice({}, opts(l)),
  meeting_invitation: (l: Locale) =>
    m.documents_category_meeting_invitation({}, opts(l)),
  minutes: (l: Locale) => m.documents_category_minutes({}, opts(l)),
  financial_statement: (l: Locale) =>
    m.documents_category_financial_statement({}, opts(l)),
}

const CONTACT_KIND_TEXT = {
  maintenance: (l: Locale) => m.building_kind_maintenance({}, opts(l)),
  property_manager: (l: Locale) =>
    m.building_kind_property_manager({}, opts(l)),
  other: (l: Locale) => m.building_kind_other({}, opts(l)),
}

const NOTE_HEADING_TEXT = {
  sauna: (l: Locale) => m.building_note_sauna({}, opts(l)),
  laundry: (l: Locale) => m.building_note_laundry({}, opts(l)),
  waste: (l: Locale) => m.building_note_waste({}, opts(l)),
  parking: (l: Locale) => m.building_note_parking({}, opts(l)),
  other: (l: Locale) => m.building_note_other({}, opts(l)),
}

const SCHEME_TEXT: Record<string, (l: Locale) => string> = {
  system: (l) => m.account_appearance_system({}, opts(l)),
  light: (l) => m.account_appearance_light({}, opts(l)),
  dark: (l) => m.account_appearance_dark({}, opts(l)),
}

// Paths in the ZIP -----------------------------------------------------------

/** Characters a file system or a ZIP reader may treat as structure. */
// eslint-disable-next-line no-control-regex
const UNSAFE = /[\u0000-\u001f\u007f/\\:*?"<>|]/g

/** A name that is safe as one segment of a path. */
export function safeName(name: string): string {
  const cleaned = name
    .replace(UNSAFE, '-')
    .replace(/^[.\s]+|[\s.]+$/g, '')
    .trim()
  return cleaned === '' ? '-' : cleaned
}

function withClash(path: string, taken: Set<string>): string {
  const dot = path.lastIndexOf('.')
  const slash = path.lastIndexOf('/')
  const hasExtension = dot > slash + 1
  const stem = hasExtension ? path.slice(0, dot) : path
  const extension = hasExtension ? path.slice(dot) : ''
  let candidate = path
  for (let n = 2; taken.has(candidate.toLowerCase()); n += 1) {
    candidate = `${stem} (${String(n)})${extension}`
  }
  taken.add(candidate.toLowerCase())
  return candidate
}

/** Where each receipt and document goes in the ZIP, by its id. */
export interface ExportPaths {
  receipts: Record<string, string>
  documents: Record<string, string>
}

/**
 * The path of every file in the ZIP: `<folder>/<street address>/<date>
 * <file name>`, with ` (2)`, ` (3)` for the same path twice. Computed before
 * any file is fetched, so the spreadsheets can name them.
 */
export function exportPaths(data: ExportData, locale: Locale): ExportPaths {
  const taken = new Set<string>()
  const address = new Map(
    data.flats.map((flat) => [flat.id, safeName(flat.streetAddress)]),
  )
  const place = (
    folder: string,
    propertyId: string,
    date: string,
    filename: string,
  ) =>
    withClash(
      `${folder}/${address.get(propertyId) ?? '-'}/${date} ${safeName(filename)}`,
      taken,
    )
  const receipts: Record<string, string> = {}
  const folderOfReceipts = safeName(
    m.data_export_folder_receipts({}, opts(locale)),
  )
  for (const entry of data.entries) {
    if (entry.receipt) {
      receipts[entry.receipt.id] = place(
        folderOfReceipts,
        entry.propertyId,
        entry.date,
        entry.receipt.filename,
      )
    }
  }
  const documents: Record<string, string> = {}
  const folderOfDocuments = safeName(
    m.data_export_folder_documents({}, opts(locale)),
  )
  for (const document of data.documents) {
    documents[document.id] = place(
      folderOfDocuments,
      document.propertyId,
      document.date,
      document.filename,
    )
  }
  return { receipts, documents }
}

// Spreadsheets ---------------------------------------------------------------

type Heading = () => string

/** The keys of the spreadsheets, in the order of the spec. */
const SHEETS = [
  'account',
  'push_devices',
  'changes',
  'flats',
  'ownership',
  'tenancies',
  'tenants',
  'rents',
  'occupants',
  'tenant_fees',
  'rent_payments',
  'deposit_returns',
  'entries',
  'charges',
  'month_exceptions',
  'treatments',
  'usage_charges',
  'documents',
  'building_contacts',
  'building_notes',
] as const
export type SheetKey = (typeof SHEETS)[number]

function fileName(key: SheetKey | 'read_me', locale: Locale): string {
  const names: Record<SheetKey | 'read_me', string> = {
    account: m.data_export_file_account({}, opts(locale)),
    push_devices: m.data_export_file_push_devices({}, opts(locale)),
    changes: m.data_export_file_changes({}, opts(locale)),
    flats: m.data_export_file_flats({}, opts(locale)),
    ownership: m.data_export_file_ownership({}, opts(locale)),
    tenancies: m.data_export_file_tenancies({}, opts(locale)),
    tenants: m.data_export_file_tenants({}, opts(locale)),
    rents: m.data_export_file_rents({}, opts(locale)),
    occupants: m.data_export_file_occupants({}, opts(locale)),
    tenant_fees: m.data_export_file_tenant_fees({}, opts(locale)),
    rent_payments: m.data_export_file_rent_payments({}, opts(locale)),
    deposit_returns: m.data_export_file_deposit_returns({}, opts(locale)),
    entries: m.data_export_file_entries({}, opts(locale)),
    charges: m.data_export_file_charges({}, opts(locale)),
    month_exceptions: m.data_export_file_month_exceptions({}, opts(locale)),
    treatments: m.data_export_file_treatments({}, opts(locale)),
    usage_charges: m.data_export_file_usage_charges({}, opts(locale)),
    documents: m.data_export_file_documents({}, opts(locale)),
    building_contacts: m.data_export_file_building_contacts({}, opts(locale)),
    building_notes: m.data_export_file_building_notes({}, opts(locale)),
    read_me: m.data_export_file_read_me({}, opts(locale)),
  }
  return `${names[key]}${key === 'read_me' ? '.txt' : '.csv'}`
}

/** What a spreadsheet holds, for the text file. */
function aboutText(key: SheetKey, locale: Locale): string {
  const texts: Record<SheetKey, string> = {
    account: m.data_export_about_account({}, opts(locale)),
    push_devices: m.data_export_about_push_devices({}, opts(locale)),
    changes: m.data_export_about_changes({}, opts(locale)),
    flats: m.data_export_about_flats({}, opts(locale)),
    ownership: m.data_export_about_ownership({}, opts(locale)),
    tenancies: m.data_export_about_tenancies({}, opts(locale)),
    tenants: m.data_export_about_tenants({}, opts(locale)),
    rents: m.data_export_about_rents({}, opts(locale)),
    occupants: m.data_export_about_occupants({}, opts(locale)),
    tenant_fees: m.data_export_about_tenant_fees({}, opts(locale)),
    rent_payments: m.data_export_about_rent_payments({}, opts(locale)),
    deposit_returns: m.data_export_about_deposit_returns({}, opts(locale)),
    entries: m.data_export_about_entries({}, opts(locale)),
    charges: m.data_export_about_charges({}, opts(locale)),
    month_exceptions: m.data_export_about_month_exceptions({}, opts(locale)),
    treatments: m.data_export_about_treatments({}, opts(locale)),
    usage_charges: m.data_export_about_usage_charges({}, opts(locale)),
    documents: m.data_export_about_documents({}, opts(locale)),
    building_contacts: m.data_export_about_building_contacts({}, opts(locale)),
    building_notes: m.data_export_about_building_notes({}, opts(locale)),
  }
  return texts[key]
}

/** The ZIP's own name: `kotivalo-<date in Finland>.zip`. */
export function exportFileName(data: ExportData): string {
  return `kotivalo-${isoDateInFinland(new Date(data.exportedAt))}.zip`
}

/** The spreadsheets, in the order of the spec. */
export function exportFiles(data: ExportData, locale: Locale): ExportSheet[] {
  const paths = exportPaths(data, locale)
  const flatName = new Map(data.flats.map((f) => [f.id, f.streetAddress]))
  const tenancyOf = new Map<string, ExportTenancy>(
    data.tenancies.map((t) => [t.id, t]),
  )
  const flat = (propertyId: string): CsvCell => flatName.get(propertyId) ?? null
  const tenantText = (tenancyId: string): string => {
    const tenants = tenancyOf.get(tenancyId)?.tenants
    return tenants === undefined ? '' : tenantNames(tenants, locale)
  }
  const tenant = (tenancyId: string): CsvCell => {
    const tenants = tenancyOf.get(tenancyId)?.tenants
    return tenants === undefined ? null : tenantNames(tenants, locale)
  }
  const day = (instant: string) => isoDateInFinland(new Date(instant))
  const e = (cents: number) => euros(cents, locale)
  /** A tenancy's increase terms in the seven columns after the reference number. */
  const increaseCells = (terms: ExportTenancy['increaseTerms']): CsvCell[] =>
    terms === null
      ? [null, null, null, null, null, null, null]
      : [
          count(terms.reviewMonth),
          count(terms.firstYear),
          METHOD_TEXT[terms.method](locale),
          terms.percentage === null ? null : percent(terms.percentage, locale),
          terms.referenceMonth?.slice(0, 7) ?? null,
          terms.referenceFigure === null ? null : count(terms.referenceFigure),
          terms.referenceRent === null ? null : e(terms.referenceRent),
        ]
  const h = (...headings: Heading[]) => headings.map((heading) => heading())
  const col = {
    flat: () => m.data_export_col_flat({}, opts(locale)),
    tenant: () => m.data_export_col_tenant({}, opts(locale)),
    from: () => m.data_export_col_from({}, opts(locale)),
    to: () => m.data_export_col_to({}, opts(locale)),
    kind: () => m.data_export_col_kind({}, opts(locale)),
    basis: () => m.data_export_col_basis({}, opts(locale)),
    description: () => m.data_export_col_description({}, opts(locale)),
    amount: () => m.data_export_col_amount({}, opts(locale)),
    note: () => m.data_export_col_note({}, opts(locale)),
    date: () => m.data_export_col_date({}, opts(locale)),
  }

  const bought = data.account.subscription
  const sheets: Record<SheetKey, string> = {
    account: csvTable(
      h(
        () => m.data_export_col_name({}, opts(locale)),
        () => m.data_export_col_email({}, opts(locale)),
        () => m.data_export_col_language({}, opts(locale)),
        () => m.data_export_col_appearance({}, opts(locale)),
        () => m.data_export_col_created({}, opts(locale)),
        () => m.data_export_col_terms_version({}, opts(locale)),
        () => m.data_export_col_terms_accepted({}, opts(locale)),
        () => m.data_export_col_whats_new_seen({}, opts(locale)),
        () => m.data_export_col_plus({}, opts(locale)),
        () => m.data_export_col_plus_since({}, opts(locale)),
        () => m.data_export_col_plus_granted_until({}, opts(locale)),
        () => m.data_export_col_plus_interval({}, opts(locale)),
        () => m.data_export_col_plus_price({}, opts(locale)),
        () => m.data_export_col_plus_started({}, opts(locale)),
        () => m.data_export_col_plus_renews({}, opts(locale)),
        () => m.data_export_col_plus_ends({}, opts(locale)),
      ),
      [
        [
          data.account.name,
          data.account.email,
          data.account.locale,
          (
            SCHEME_TEXT[data.account.colorScheme] ??
            (() => data.account.colorScheme)
          )(locale),
          day(data.account.createdAt),
          data.account.termsVersion === null
            ? ''
            : String(data.account.termsVersion),
          data.account.termsAcceptedAt === null
            ? ''
            : day(data.account.termsAcceptedAt),
          data.account.whatsNewSeen ?? '',
          data.account.plusSince === null
            ? m.data_export_no({}, opts(locale))
            : m.data_export_yes({}, opts(locale)),
          data.account.plusSince === null ? '' : day(data.account.plusSince),
          data.account.plusEndsAt === null ? '' : day(data.account.plusEndsAt),
          bought === null
            ? ''
            : bought.interval === 'year'
              ? m.plus_interval_year({}, opts(locale))
              : m.plus_interval_month({}, opts(locale)),
          bought === null ? '' : e(bought.amount),
          bought?.startedOn ?? '',
          bought?.renewsOn ?? '',
          bought?.endsOn ?? '',
        ],
      ],
      locale,
    ),

    push_devices: csvTable(
      h(
        () => m.data_export_col_turned_on({}, opts(locale)),
        () => m.data_export_col_push_service({}, opts(locale)),
      ),
      data.pushDevices.map((d) => [day(d.createdAt), d.host]),
      locale,
    ),

    changes: csvTable(
      h(
        () => m.data_export_col_time({}, opts(locale)),
        col.flat,
        () => m.data_export_col_change({}, opts(locale)),
      ),
      data.changes.map((c) => [
        dayTimeInFinland(new Date(c.createdAt)),
        c.streetAddress,
        isChangeKind(c.kind) ? changeText[c.kind](opts(locale)) : c.kind,
      ]),
      locale,
    ),

    flats: csvTable(
      h(
        () => m.data_export_col_address({}, opts(locale)),
        () => m.data_export_col_postcode({}, opts(locale)),
        () => m.data_export_col_city({}, opts(locale)),
        () => m.data_export_col_rooms({}, opts(locale)),
        () => m.data_export_col_floor_area({}, opts(locale)),
        () => m.data_export_col_housing_company({}, opts(locale)),
        () => m.data_export_col_business_id({}, opts(locale)),
        () => m.data_export_col_apartment({}, opts(locale)),
        () => m.data_export_col_role({}, opts(locale)),
        () => m.data_export_col_archived({}, opts(locale)),
      ),
      data.flats.map((f: ExportFlat) => [
        f.streetAddress,
        f.postcode,
        f.city,
        f.roomCount === null ? null : count(f.roomCount),
        f.floorArea === null ? null : tenths(f.floorArea, locale),
        f.housingCompanyName,
        f.businessId,
        f.apartmentNumber,
        ROLE_TEXT[f.role](locale),
        YES_NO(f.archived, locale),
      ]),
      locale,
    ),

    ownership: csvTable(
      h(
        col.flat,
        () => m.data_export_col_owner({}, opts(locale)),
        () => m.data_export_col_share({}, opts(locale)),
        col.from,
        col.to,
        () => m.data_export_col_reason({}, opts(locale)),
      ),
      data.ownership.map((o) => [
        flat(o.propertyId),
        personName(o.owner, { locale }),
        percent(o.share, locale),
        o.validFrom,
        o.validTo,
        o.reason === null ? null : REASON_TEXT[o.reason](locale),
      ]),
      locale,
    ),

    tenancies: csvTable(
      h(
        col.flat,
        col.tenant,
        () => m.data_export_col_contract_type({}, opts(locale)),
        () => m.data_export_col_contract_made({}, opts(locale)),
        col.from,
        () => m.data_export_col_term_end({}, opts(locale)),
        () => m.data_export_col_due_day({}, opts(locale)),
        () => m.data_export_col_deposit({}, opts(locale)),
        () => m.data_export_col_last_day({}, opts(locale)),
        () => m.data_export_col_ended_by({}, opts(locale)),
        () => m.data_export_col_notice_date({}, opts(locale)),
        () => m.data_export_col_rent_account({}, opts(locale)),
        () => m.data_export_col_rent_account_holder({}, opts(locale)),
        () => m.data_export_col_reference({}, opts(locale)),
        () => m.data_export_col_review_month({}, opts(locale)),
        () => m.data_export_col_first_year({}, opts(locale)),
        () => m.data_export_col_increase_method({}, opts(locale)),
        () => m.data_export_col_increase_percentage({}, opts(locale)),
        () => m.data_export_col_reference_month({}, opts(locale)),
        () => m.data_export_col_point_figure({}, opts(locale)),
        () => m.data_export_col_reference_rent({}, opts(locale)),
      ),
      data.tenancies.map((t) => [
        flat(t.propertyId),
        tenantNames(t.tenants, locale),
        CONTRACT_TEXT[t.contractType](locale),
        t.contractMade,
        t.validFrom,
        t.termEnd,
        count(t.dueDay),
        t.deposit === null ? null : e(t.deposit),
        t.validTo,
        t.noticeGivenBy === null ? null : NOTICE_TEXT[t.noticeGivenBy](locale),
        t.noticeDate,
        t.rentAccountIban,
        t.rentAccountHolder,
        t.reference,
        ...increaseCells(t.increaseTerms),
      ]),
      locale,
    ),

    tenants: csvTable(
      h(
        col.flat,
        col.from,
        () => m.data_export_col_first_name({}, opts(locale)),
        () => m.data_export_col_last_name({}, opts(locale)),
        () => m.data_export_col_phone({}, opts(locale)),
        () => m.data_export_col_email({}, opts(locale)),
      ),
      data.tenancies.flatMap((t) =>
        t.tenants.map((tenant) => [
          flat(t.propertyId),
          t.validFrom,
          tenant.firstName,
          tenant.lastName,
          tenant.phone,
          tenant.email,
        ]),
      ),
      locale,
    ),

    rents: csvTable(
      h(
        col.flat,
        col.tenant,
        col.from,
        col.to,
        () => m.data_export_col_rent({}, opts(locale)),
        () => m.data_export_col_index_month({}, opts(locale)),
        () => m.data_export_col_point_figure({}, opts(locale)),
      ),
      data.rents.map((r) => [
        flat(tenancyOf.get(r.tenancyId)?.propertyId ?? ''),
        tenant(r.tenancyId),
        r.validFrom,
        r.validTo,
        e(r.value),
        r.indexMonth?.slice(0, 7) ?? null,
        r.indexFigure === null ? null : count(r.indexFigure),
      ]),
      locale,
    ),

    occupants: csvTable(
      h(col.flat, col.tenant, col.from, col.to, () =>
        m.data_export_col_occupants({}, opts(locale)),
      ),
      data.occupants.map((o) => [
        flat(tenancyOf.get(o.tenancyId)?.propertyId ?? ''),
        tenant(o.tenancyId),
        o.validFrom,
        o.validTo,
        count(o.value),
      ]),
      locale,
    ),

    tenant_fees: csvTable(
      h(
        col.flat,
        col.tenant,
        col.kind,
        col.basis,
        col.description,
        col.from,
        col.to,
        col.amount,
      ),
      data.tenantFees.map((f) => [
        flat(tenancyOf.get(f.tenancyId)?.propertyId ?? ''),
        tenant(f.tenancyId),
        KIND_TEXT[f.kind](locale),
        BASIS_TEXT[f.basis](locale),
        f.description,
        f.validFrom,
        f.validTo,
        e(f.value),
      ]),
      locale,
    ),

    rent_payments: csvTable(
      h(
        col.flat,
        col.tenant,
        () => m.data_export_col_month({}, opts(locale)),
        col.amount,
        () => m.data_export_col_paid_on({}, opts(locale)),
      ),
      data.rentPayments.map((p) => [
        flat(p.propertyId),
        tenant(p.tenancyId),
        p.month,
        e(p.amount),
        p.paidOn,
      ]),
      locale,
    ),

    deposit_returns: csvTable(
      h(
        col.flat,
        col.tenant,
        () => m.data_export_col_returned_on({}, opts(locale)),
        () => m.data_export_col_deposit({}, opts(locale)),
        () => m.data_export_col_rent_kept({}, opts(locale)),
        () => m.data_export_col_damage_kept({}, opts(locale)),
        () => m.data_export_col_returned({}, opts(locale)),
        col.note,
      ),
      data.depositReturns.map((r) => {
        const deposit = tenancyOf.get(r.tenancyId)?.deposit ?? null
        return [
          flat(r.propertyId),
          tenant(r.tenancyId),
          r.returnedOn,
          deposit === null ? null : e(deposit),
          e(r.rentKept),
          e(r.damageKept),
          deposit === null ? null : e(deposit - r.rentKept - r.damageKept),
          r.note,
        ]
      }),
      locale,
    ),

    entries: csvTable(
      h(
        col.flat,
        col.date,
        () => m.data_export_col_type({}, opts(locale)),
        () => m.data_export_col_category({}, opts(locale)),
        () => m.data_export_col_deduction({}, opts(locale)),
        col.amount,
        col.note,
        () => m.data_export_col_receipt({}, opts(locale)),
      ),
      data.entries.map((x) => [
        flat(x.propertyId),
        x.date,
        TYPE_TEXT[x.type](locale),
        CATEGORY_TEXT[x.category](locale),
        x.improvementDeduction === null
          ? null
          : DEDUCTION_TEXT[x.improvementDeduction](locale),
        e(x.amount),
        x.note,
        x.receipt ? (paths.receipts[x.receipt.id] ?? null) : null,
      ]),
      locale,
    ),

    charges: csvTable(
      h(
        col.flat,
        () => m.data_export_col_charge({}, opts(locale)),
        col.from,
        col.to,
        col.amount,
      ),
      data.charges.map((c) => [
        flat(c.propertyId),
        c.kind === 'maintenance'
          ? m.data_export_charge_maintenance({}, opts(locale))
          : c.name === null
            ? m.data_export_charge_financing({}, opts(locale))
            : `${m.data_export_charge_financing({}, opts(locale))}: ${c.name}`,
        c.validFrom,
        c.validTo,
        e(c.amount),
      ]),
      locale,
    ),

    month_exceptions: csvTable(
      h(
        col.flat,
        () => m.data_export_col_rent_or_charge({}, opts(locale)),
        () => m.data_export_col_month({}, opts(locale)),
        col.amount,
        col.note,
      ),
      data.monthExceptions.map((x) => [
        flat(x.propertyId),
        x.kind === 'rent'
          ? `${m.data_export_col_rent({}, opts(locale))}: ${tenantText(x.tenancyId ?? '')}`
          : x.kind === 'maintenance'
            ? m.data_export_charge_maintenance({}, opts(locale))
            : x.kind === 'usage_charge'
              ? [KIND_TEXT[x.usageKind ?? 'other'](locale), x.name]
                  .filter((part) => part !== null)
                  .join(': ') +
                (x.usageSince === undefined ? '' : ` (${x.usageSince})`)
              : x.name === null
                ? m.data_export_charge_financing({}, opts(locale))
                : `${m.data_export_charge_financing({}, opts(locale))}: ${x.name}`,
        x.month,
        e(x.amount),
        x.note,
      ]),
      locale,
    ),

    treatments: csvTable(
      h(col.flat, col.from, col.to, () =>
        m.data_export_col_treatment({}, opts(locale)),
      ),
      data.treatments.map((t) => [
        flat(t.propertyId),
        t.validFrom,
        t.validTo,
        TREATMENT_TEXT[t.treatment](locale),
      ]),
      locale,
    ),

    usage_charges: csvTable(
      h(
        col.flat,
        col.kind,
        col.basis,
        col.description,
        col.from,
        col.to,
        col.amount,
      ),
      data.usageCharges.map((u) => [
        flat(u.propertyId),
        KIND_TEXT[u.kind](locale),
        BASIS_TEXT[u.basis](locale),
        u.description,
        u.validFrom,
        u.validTo,
        e(u.amount),
      ]),
      locale,
    ),

    documents: csvTable(
      h(
        col.flat,
        col.kind,
        () => m.data_export_col_document_name({}, opts(locale)),
        col.date,
        col.tenant,
        () => m.data_export_col_file_name({}, opts(locale)),
        () => m.data_export_col_file_path({}, opts(locale)),
      ),
      data.documents.map((d) => [
        flat(d.propertyId),
        // A housing company paper's category says more than its kind.
        d.category === null
          ? DOCUMENT_TEXT[d.kind](locale)
          : DOCUMENT_CATEGORY_TEXT[d.category](locale),
        d.name,
        d.date,
        d.tenancyId === null ? null : tenant(d.tenancyId),
        d.filename,
        paths.documents[d.id] ?? null,
      ]),
      locale,
    ),

    building_contacts: csvTable(
      h(
        col.flat,
        col.kind,
        () => m.data_export_col_name({}, opts(locale)),
        () => m.data_export_col_phone({}, opts(locale)),
        () => m.data_export_col_on_call({}, opts(locale)),
        () => m.data_export_col_email({}, opts(locale)),
        () => m.data_export_col_website({}, opts(locale)),
        () => m.data_export_col_fault_report({}, opts(locale)),
      ),
      data.buildingContacts.map((c) => [
        flat(c.propertyId),
        CONTACT_KIND_TEXT[c.kind](locale),
        c.name,
        c.phone,
        c.onCallPhone,
        c.email,
        c.websiteUrl,
        c.faultReportUrl,
      ]),
      locale,
    ),

    building_notes: csvTable(
      h(
        col.flat,
        () => m.data_export_col_heading({}, opts(locale)),
        () => m.data_export_col_text({}, opts(locale)),
      ),
      data.buildingNotes.map((n) => [
        flat(n.propertyId),
        NOTE_HEADING_TEXT[n.heading](locale),
        n.text,
      ]),
      locale,
    ),
  }

  return SHEETS.map((key) => ({
    name: fileName(key, locale),
    text: sheets[key],
  }))
}

/** The name of the text file about the export. */
export function readMeName(locale: Locale): string {
  return fileName('read_me', locale)
}

/**
 * The text file: when the export was made, whose it is, what each
 * spreadsheet holds, how to open them if the columns run together, and the
 * files that could not be included.
 */
export function readMe(
  data: ExportData,
  missing: readonly string[],
  locale: Locale,
  now: Date,
): string {
  const made = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Helsinki',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(now)
  const lines = [
    m.data_export_read_me_title({}, opts(locale)),
    '',
    m.data_export_read_me_made({ time: made }, opts(locale)),
    m.data_export_read_me_account(
      { name: data.account.name, email: data.account.email },
      opts(locale),
    ),
    '',
    m.data_export_read_me_files({}, opts(locale)),
    ...SHEETS.map(
      (key) => `- ${fileName(key, locale)}: ${aboutText(key, locale)}`,
    ),
    '',
    m.data_export_read_me_excel({}, opts(locale)),
  ]
  if (missing.length > 0) {
    lines.push('', m.data_export_read_me_missing({}, opts(locale)))
    lines.push(...missing.map((path) => `- ${path}`))
  }
  return lines.join('\r\n') + '\r\n'
}
