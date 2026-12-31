// What the data export holds, as the server function returns it (openspec:
// data-export). Plain JSON: ids where the files need them (`receipt.id`,
// `document.id`) and the people shown by display name, never by email
// address. Every table is a flat list of rows; `export-files.ts` turns them
// into the spreadsheets in the browser.
import type { RentIncreaseTerms } from '#/features/rent-increases/terms'
import type { PlusInterval } from '#/lib/plus-price'
import type { IsoDate } from '#/lib/dates'
import type {
  BuildingContactKind,
  ChargeBasis,
  ChargeKind,
  ContractType,
  DocumentCategory,
  DocumentKind,
  FinancingTreatment,
  ImprovementDeduction,
  NoticeGiver,
  OwnershipReason,
  TransactionCategory,
  TransactionType,
} from '#/server/db/schema'
import type { Tenant } from '#/lib/tenant-names'

/** How the user is tied to a flat in the export. */
export type ExportRole = 'owner' | 'member' | 'member_recording' | 'former'

export interface ExportAccount {
  name: string
  email: string
  /** 'fi', 'sv' or 'en'. */
  locale: string
  /** 'system', 'light' or 'dark'. */
  colorScheme: string
  /** An instant, ISO 8601. */
  createdAt: string
  /** The version of the terms of use the user accepted; null if none. */
  termsVersion: number | null
  /** When they were accepted, an instant (ISO 8601); null if never. */
  termsAcceptedAt: string | null
  /** The id of the newest entry of what is new seen; null if none. */
  whatsNewSeen: string | null
  /** When the user got Kotivalo Plus, an instant; null without Plus. */
  plusSince: string | null
  /** When a Plus granted for a limited time ends, an instant; null for others. */
  plusEndsAt: string | null
  /** The subscription they bought, without the payment provider's ids. */
  subscription: ExportSubscription | null
}

export interface ExportSubscription {
  interval: PlusInterval
  /** In cents, as bought. */
  amount: number
  /** Dates in Finland. */
  startedOn: string
  renewsOn: string | null
  endsOn: string | null
}

/**
 * A device with push reminders on: the day it was turned on and its push
 * service's host. Never the subscription's address or keys.
 */
export interface ExportPushDevice {
  /** An instant, ISO 8601. */
  createdAt: string
  host: string
}

export interface ExportFlat {
  id: string
  streetAddress: string
  postcode: string
  city: string
  /** Null for a former flat, which gives its address only. */
  roomCount: number | null
  /** Tenths of m². */
  floorArea: number | null
  housingCompanyName: string | null
  businessId: string | null
  apartmentNumber: string | null
  role: ExportRole
  /** Archived by the user for themselves. */
  archived: boolean
}

export interface ExportOwnership {
  propertyId: string
  /** `null` for a deleted account. */
  owner: string | null
  /** Basis points. */
  share: number
  validFrom: IsoDate
  validTo: IsoDate | null
  reason: OwnershipReason | null
}

export interface ExportTenancy {
  id: string
  propertyId: string
  /** The tenants in order. */
  tenants: Tenant[]
  contractType: ContractType
  /** Null for a contract not made: the cell is left empty. */
  contractMade: IsoDate | null
  validFrom: IsoDate
  termEnd: IsoDate | null
  dueDay: number
  /** Cents. */
  deposit: number | null
  /** The last day; null while the tenancy runs. */
  validTo: IsoDate | null
  noticeGivenBy: NoticeGiver | null
  noticeDate: IsoDate | null
  /** The account the rent is paid to, `FI` and 16 digits; null until set. */
  rentAccountIban: string | null
  /** The account holder's name; null until set. */
  rentAccountHolder: string | null
  /** The tenancy's reference number, 9 digits; null until one is drawn. */
  reference: string | null
  /** What the lease says about rent increases; null without terms. */
  increaseTerms: Omit<RentIncreaseTerms, 'tenancyId'> | null
}

/** One period of a value inside a tenancy: its rent, or its occupants. */
export interface ExportTenancyPeriod {
  tenancyId: string
  validFrom: IsoDate
  validTo: IsoDate | null
  /** Cents for a rent, a head count for occupants. */
  value: number
}

/** A rent period, with the index figure its increase used (if it stored one). */
export interface ExportRent extends ExportTenancyPeriod {
  indexMonth: IsoDate | null
  indexFigure: number | null
}

export interface ExportTenantFee extends ExportTenancyPeriod {
  kind: ChargeKind
  basis: ChargeBasis
  description: string | null
}

export interface ExportRentPayment {
  propertyId: string
  tenancyId: string
  /** `YYYY-MM`. */
  month: string
  /** Cents. */
  amount: number
  paidOn: IsoDate
}

export interface ExportDepositReturn {
  propertyId: string
  tenancyId: string
  returnedOn: IsoDate
  rentKept: number
  damageKept: number
  note: string | null
}

export interface ExportEntry {
  propertyId: string
  type: TransactionType
  category: TransactionCategory
  /** An improvement's deduction choice; null for other categories. */
  improvementDeduction: ImprovementDeduction | null
  /** Cents. */
  amount: number
  date: IsoDate
  note: string | null
  receipt: {
    id: string
    filename: string
    contentType: string
    size: number
  } | null
}

/** One period of a flat's maintenance or financing charge. */
export interface ExportCharge {
  propertyId: string
  /** `maintenance` or the name of a financing charge (null if unnamed). */
  kind: 'maintenance' | 'financing'
  name: string | null
  validFrom: IsoDate
  validTo: IsoDate | null
  /** Cents per month. */
  amount: number
}

/**
 * One one-off month (openspec: data-export, "What the data export
 * contains"): of a tenancy's rent, or of the maintenance charge, a
 * financing charge or a usage charge.
 */
export interface ExportMonthException {
  propertyId: string
  kind: 'rent' | 'maintenance' | 'financing' | 'usage_charge'
  /** The tenancy, for a rent. */
  tenancyId: string | null
  /** A financing charge's name (null if unnamed), or a usage charge's description. */
  name: string | null
  /** The kind of a usage charge. */
  usageKind?: ChargeKind
  /**
   * A usage charge's first start, set only when the flat has another usage
   * charge of the same name, so the row can be told apart.
   */
  usageSince?: IsoDate
  /** `YYYY-MM`. */
  month: string
  /** Cents: the month's amount. */
  amount: number
  note: string | null
}

export interface ExportTreatment {
  propertyId: string
  validFrom: IsoDate
  validTo: IsoDate | null
  treatment: FinancingTreatment
}

export interface ExportUsageCharge {
  propertyId: string
  kind: ChargeKind
  basis: ChargeBasis
  description: string | null
  validFrom: IsoDate
  validTo: IsoDate | null
  /** Cents per month, or per occupant per month. */
  amount: number
}

export interface ExportDocument {
  id: string
  propertyId: string
  tenancyId: string | null
  kind: DocumentKind
  category: DocumentCategory | null
  name: string
  date: IsoDate
  filename: string
}

/** A contact of a flat's building (openspec: building-info). */
export interface ExportBuildingContact {
  propertyId: string
  kind: BuildingContactKind
  name: string | null
  phone: string | null
  onCallPhone: string | null
  email: string | null
  websiteUrl: string | null
  faultReportUrl: string | null
}

/** One note of a flat's building, with its heading. */
export interface ExportBuildingNote {
  propertyId: string
  heading: 'sauna' | 'laundry' | 'waste' | 'parking' | 'other'
  text: string
}

/** One of the user's own changes to a flat (openspec: change-history). */
export interface ExportChange {
  /** An instant, ISO 8601. */
  createdAt: string
  streetAddress: string
  /** The change's kind, a `ChangeKind` when this version knows it. */
  kind: string
}

export interface ExportData {
  /** When the data was read: an instant, ISO 8601. */
  exportedAt: string
  account: ExportAccount
  pushDevices: ExportPushDevice[]
  changes: ExportChange[]
  flats: ExportFlat[]
  ownership: ExportOwnership[]
  tenancies: ExportTenancy[]
  rents: ExportRent[]
  occupants: ExportTenancyPeriod[]
  tenantFees: ExportTenantFee[]
  rentPayments: ExportRentPayment[]
  depositReturns: ExportDepositReturn[]
  entries: ExportEntry[]
  charges: ExportCharge[]
  monthExceptions: ExportMonthException[]
  treatments: ExportTreatment[]
  usageCharges: ExportUsageCharge[]
  documents: ExportDocument[]
  buildingContacts: ExportBuildingContact[]
  buildingNotes: ExportBuildingNote[]
}
