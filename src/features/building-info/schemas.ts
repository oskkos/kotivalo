// Input for a flat's building info, shared by the forms and the server
// functions (openspec: building-info). Errors are reason codes, never text.
import { z } from 'zod'
import type { FieldReason } from '#/lib/reasons'
import {
  BUILDING_CONTACT_KINDS,
  type ContactDetail,
  fieldsOf,
} from './contact-fields'
import { parseLink } from './link'
import { parsePhone } from './phone'

const id = z.string().min(1).max(64)

/** The longest name, in characters. */
export const MAX_CONTACT_NAME_LENGTH = 100
/** The longest email address (RFC 5321). */
const MAX_EMAIL_LENGTH = 254
/** The longest note, in characters. */
export const MAX_NOTE_LENGTH = 500

/** The most contacts a flat has. */
export const MAX_BUILDING_CONTACTS = 10

const issue = (context: z.RefinementCtx, message: FieldReason) => {
  context.addIssue({ code: 'custom', message })
  return z.NEVER
}

/**
 * An optional text, trimmed, with its checks; missing when empty (a form
 * sends an empty string for a field left empty).
 */
const optional = (check: (text: string, context: z.RefinementCtx) => string) =>
  z
    .string({ error: 'text_too_long' satisfies FieldReason })
    .optional()
    .transform((text, context) => {
      const trimmed = text?.trim()
      return trimmed === undefined || trimmed === ''
        ? undefined
        : check(trimmed, context)
    })

const name = optional((text, context) =>
  text.length > MAX_CONTACT_NAME_LENGTH
    ? issue(context, 'text_too_long')
    : text,
)

const phone = optional(
  (text, context) => parsePhone(text) ?? issue(context, 'phone_invalid'),
)

const email = optional((text, context) =>
  text.length > MAX_EMAIL_LENGTH || !z.email().safeParse(text).success
    ? issue(context, 'email_invalid')
    : text,
)

const link = optional(
  (text, context) => parseLink(text) ?? issue(context, 'link_invalid'),
)

/** The kind: none is chosen at first, which a form sends as an empty string. */
const kind = z
  .string({ error: 'contact_kind_required' satisfies FieldReason })
  .transform((text, context) => {
    const chosen = BUILDING_CONTACT_KINDS.find((kind) => kind === text)
    return chosen ?? issue(context, 'contact_kind_required')
  })

/** A contact's details as a form holds them. */
export const contactFields = z.object({
  kind,
  name,
  phone,
  onCallPhone: phone,
  email,
  websiteUrl: link,
  faultReportUrl: link,
})

export interface BuildingContactDetails {
  kind: (typeof BUILDING_CONTACT_KINDS)[number]
  name: string | null
  phone: string | null
  onCallPhone: string | null
  email: string | null
  websiteUrl: string | null
  faultReportUrl: string | null
}

/**
 * Drops the details the kind doesn't have, stores a missing one as null, and
 * asks for a name from the kind `other` and for a way to reach the contact.
 */
function finish<T extends z.infer<typeof contactFields>>(
  fields: T,
  context: z.RefinementCtx,
): Omit<T, ContactDetail> & BuildingContactDetails {
  const kept = fieldsOf(fields.kind)
  const detail = (key: ContactDetail) =>
    kept.includes(key) ? (fields[key] ?? null) : null
  if (fields.kind === 'other' && detail('name') === null) {
    context.addIssue({
      code: 'custom',
      message: 'contact_name_required' satisfies FieldReason,
      path: ['name'],
    })
  }
  if (
    detail('phone') === null &&
    detail('onCallPhone') === null &&
    detail('email') === null &&
    detail('websiteUrl') === null &&
    detail('faultReportUrl') === null
  ) {
    context.addIssue({
      code: 'custom',
      message: 'contact_detail_required' satisfies FieldReason,
      path: ['phone'],
    })
  }
  return {
    ...fields,
    kind: fields.kind,
    name: detail('name'),
    phone: detail('phone'),
    onCallPhone: detail('onCallPhone'),
    email: detail('email'),
    websiteUrl: detail('websiteUrl'),
    faultReportUrl: detail('faultReportUrl'),
  }
}

/** What the contact form checks as the user types: the details alone. */
export const contactFormSchema = contactFields.transform(finish)

export const addContactInput = contactFields
  .extend({ propertyId: id })
  .transform(finish)

export const updateContactInput = contactFields
  .extend({ propertyId: id, contactId: id })
  .transform(finish)

export const contactRefInput = z.object({ propertyId: id, contactId: id })

/** Line breaks are made one character before the length is counted. */
const note = optional((text, context) => {
  const normalised = text.replaceAll('\r\n', '\n')
  return normalised.length > MAX_NOTE_LENGTH
    ? issue(context, 'building_note_too_long')
    : normalised
})

/** The notes as a form holds them: line breaks kept, an empty text missing. */
export const notesFields = z.object({
  sauna: note,
  laundry: note,
  waste: note,
  parking: note,
  other: note,
})

export const saveNotesInput = notesFields
  .extend({ propertyId: id })
  .transform((fields) => ({
    ...fields,
    sauna: fields.sauna ?? null,
    laundry: fields.laundry ?? null,
    waste: fields.waste ?? null,
    parking: fields.parking ?? null,
    other: fields.other ?? null,
  }))

export const propertyRefInput = z.object({ propertyId: id })
