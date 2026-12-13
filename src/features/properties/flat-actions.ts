// The items of a flat's actions, built once for the details page's menu and,
// on wide screens, its panel (spec: "The flat details page" and "The flat's
// actions beside its details on wide screens"). Both renderings follow the
// same rules on who sees which item.
import { m } from '#/paraglide/messages.js'

export type FlatCommand = 'archive' | 'restore' | 'delete'
export type FlatActionGroup = 'pages' | 'actions' | 'danger'

type FlatLink =
  | '/properties/$propertyId/edit'
  | '/properties/$propertyId/tenancy/$tenancyId/end'
  | '/properties/$propertyId/tenancy/new'
  | '/properties/$propertyId/amounts'
  | '/properties/$propertyId/rent'
  | '/properties/$propertyId/transactions'
  | '/properties/$propertyId/documents'
  | '/properties/$propertyId/sharing'

export type FlatAction = {
  /** Unique within the list. */
  id: string
  group: FlatActionGroup
  label: string
} & (
  | {
      kind: 'link'
      to: FlatLink
      params: { propertyId: string; tenancyId?: string }
    }
  | { kind: 'action'; action: FlatCommand }
)

export interface FlatActionsInput {
  propertyId: string
  /** The user owns a share of the flat (a member doesn't). */
  owner: boolean
  /**
   * The user may record on the flat's tenancies and money: an owner, or a
   * member with recording rights, within
   * their plan (openspec: plus). Ownership, sharing, archiving and deleting
   * follow `owner` only.
   */
  canRecord: boolean
  /** The tenancy an owner can end, if any. */
  canEndTenancyId: string | null
  /** The user has archived the flat. */
  archived: boolean
}

/** The visible items, in the menu's order, each with its group. */
export function flatActions(input: FlatActionsInput): FlatAction[] {
  const params = { propertyId: input.propertyId }
  const link = (
    id: string,
    group: FlatActionGroup,
    to: FlatLink,
    label: string,
    extra: { tenancyId?: string } = {},
  ): FlatAction => ({
    id,
    group,
    label,
    kind: 'link',
    to,
    params: { ...params, ...extra },
  })
  const items: FlatAction[] = [
    link(
      'edit',
      'actions',
      '/properties/$propertyId/edit',
      m.property_edit_title(),
    ),
  ]
  if (input.canRecord && input.canEndTenancyId !== null) {
    items.push(
      link(
        'end-tenancy',
        'actions',
        '/properties/$propertyId/tenancy/$tenancyId/end',
        m.tenancy_end_title(),
        { tenancyId: input.canEndTenancyId },
      ),
    )
  }
  if (input.canRecord) {
    items.push(
      link(
        'add-tenant',
        'actions',
        '/properties/$propertyId/tenancy/new',
        m.tenancy_add(),
      ),
    )
  }
  items.push(
    link(
      'amounts',
      'pages',
      '/properties/$propertyId/amounts',
      m.amounts_title(),
    ),
    link(
      'rent',
      'pages',
      '/properties/$propertyId/rent',
      m.rent_payments_title(),
    ),
    link(
      'transactions',
      'pages',
      '/properties/$propertyId/transactions',
      m.transactions_title(),
    ),
    link(
      'documents',
      'pages',
      '/properties/$propertyId/documents',
      m.documents_title(),
    ),
    link(
      'sharing',
      'pages',
      '/properties/$propertyId/sharing',
      m.ownership_title(),
    ),
  )
  items.push(
    input.archived
      ? {
          id: 'restore',
          group: 'danger',
          label: m.property_restore(),
          kind: 'action',
          action: 'restore',
        }
      : {
          id: 'archive',
          group: 'danger',
          label: m.property_archive(),
          kind: 'action',
          action: 'archive',
        },
  )
  if (input.owner) {
    items.push({
      id: 'delete',
      group: 'danger',
      label: m.property_delete(),
      kind: 'action',
      action: 'delete',
    })
  }
  return items
}
