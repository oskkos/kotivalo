// Where the buttons of a flat's charge amounts lead, on both pages that show
// them (openspec: recurring-amounts, "The charges and their months on one page
// on wide screens").
import { useRouter } from '@tanstack/react-router'
import { kindSlug } from './labels'
import type { AmountActions } from './RecurringAmountsPage'

export function useAmountActions(propertyId: string): AmountActions {
  const router = useRouter()
  return {
    onEdit: (what) => {
      if (what === 'treatment') {
        void router.navigate({
          to: '/properties/$propertyId/amounts/treatment',
          params: { propertyId },
        })
      } else {
        void router.navigate({
          to: '/properties/$propertyId/amounts/$kind',
          params: { propertyId, kind: kindSlug(what) },
        })
      }
    },
    onEditCharge: (chargeId) => {
      void router.navigate({
        to: '/properties/$propertyId/amounts/financing/$chargeId',
        params: { propertyId, chargeId },
      })
    },
    onAddException: () => {
      void router.navigate({
        to: '/properties/$propertyId/amounts/one-off',
        params: { propertyId },
        search: {},
      })
    },
    onEditException: (charge, month) => {
      void router.navigate({
        to: '/properties/$propertyId/amounts/one-off',
        params: { propertyId },
        search: { charge, month },
      })
    },
    onAddCharge: () => {
      void router.navigate({
        to: '/properties/$propertyId/amounts/financing/new',
        params: { propertyId },
      })
    },
  }
}
