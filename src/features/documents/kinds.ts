// The kinds of a flat's document, with their words (openspec: documents).
// The order is the documents page's group order.
import { z } from 'zod'
import { formatDate, formatFileSize } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_KINDS,
  type DocumentCategory,
  type DocumentKind,
} from '#/server/db/schema'

export { DOCUMENT_CATEGORIES, DOCUMENT_KINDS }

/** A kind's name for one document, e.g. in the form and on details. */
export const kindLabel: Record<DocumentKind, () => string> = {
  lease: () => m.documents_kind_lease(),
  housing_company: () => m.documents_kind_housing_company(),
  other: () => m.documents_kind_other(),
}

/** A housing company paper's category, in the form and on details. */
export const categoryLabel: Record<DocumentCategory, () => string> = {
  charges: () => m.documents_category_charges(),
  notice: () => m.documents_category_notice(),
  meeting_invitation: () => m.documents_category_meeting_invitation(),
  minutes: () => m.documents_category_minutes(),
  financial_statement: () => m.documents_category_financial_statement(),
}

/**
 * The groups of the documents page, in its order: the lease, each category,
 * the housing company papers without one, other.
 */
export const DOCUMENT_GROUPS = [
  'lease',
  ...DOCUMENT_CATEGORIES,
  'housing_company',
  'other',
] as const
export type DocumentGroup = (typeof DOCUMENT_GROUPS)[number]

/** A group's name: the heading and the filter. */
export const groupHeading: Record<DocumentGroup, () => string> = {
  lease: () => m.documents_heading_lease(),
  charges: () => m.documents_heading_charges(),
  notice: () => m.documents_heading_notice(),
  meeting_invitation: () => m.documents_heading_meeting_invitation(),
  minutes: () => m.documents_heading_minutes(),
  financial_statement: () => m.documents_heading_financial_statement(),
  housing_company: () => m.documents_heading_housing_company(),
  other: () => m.documents_heading_other(),
}

/** The group a document belongs to. */
export function groupOf(document: {
  kind: DocumentKind
  category: DocumentCategory | null
}): DocumentGroup {
  return document.kind === 'housing_company' && document.category !== null
    ? document.category
    : document.kind
}

/**
 * What a document is called: its category, or without one its kind (a
 * housing company paper's category says more than its kind).
 */
export function documentTypeLabel(document: {
  kind: DocumentKind
  category: DocumentCategory | null
}): string {
  return document.kind === 'housing_company' && document.category !== null
    ? categoryLabel[document.category]()
    : kindLabel[document.kind]()
}

/** Where a document's file is served; `download` sends it as an attachment. */
export function documentUrl(documentId: string, download = false) {
  const path = `/api/documents/${encodeURIComponent(documentId)}`
  return download ? `${path}?download=1` : path
}

/** The documents grouped in the fixed order, keeping their order. */
export function groupDocuments<
  T extends { kind: DocumentKind; category: DocumentCategory | null },
>(documents: readonly T[]): { group: DocumentGroup; documents: T[] }[] {
  return DOCUMENT_GROUPS.map((group) => ({
    group,
    documents: documents.filter((document) => groupOf(document) === group),
  })).filter((entry) => entry.documents.length > 0)
}

/**
 * The parts of a document's row under its name: the category (or without one
 * the kind), the date and the size. The first is left out when the name is
 * its own name (a lease named "Vuokrasopimus"), ignoring case and spaces, so
 * it isn't said twice.
 */
export function documentLine(document: {
  name: string
  kind: DocumentKind
  category: DocumentCategory | null
  date: string
  size: number
}): string[] {
  const kind = documentTypeLabel(document)
  const sameName =
    document.name.trim().toLocaleLowerCase() === kind.toLocaleLowerCase()
  return [
    ...(sameName ? [] : [kind]),
    formatDate(document.date),
    formatFileSize(document.size),
  ]
}

/** `?group=` of the documents page; anything unknown means all of them. */
export const groupSearch = z.enum(DOCUMENT_GROUPS).optional().catch(undefined)

/** The group to show: one without documents means all of them. */
export function shownGroup(
  groups: readonly { group: DocumentGroup }[],
  chosen: DocumentGroup | undefined,
): DocumentGroup | undefined {
  return groups.some(({ group }) => group === chosen) ? chosen : undefined
}
