// Where the buttons of a flat's charge amounts lead, on both pages that show
// them (openspec: recurring-amounts, "The charges and their months on one page
// on wide screens"). The forms return to the year shown.
import { useRouter } from '@tanstack/react-router'
import { kindSlug } from './labels'
import type { AmountActions } from './RecurringAmountsPage'

export function useAmountActions(
  propertyId: string,
  year: number | undefined,
): AmountActions {
  const router = useRouter()
  return {
    onEdit: (what) => {
      if (what === 'treatment') {
        void router.navigate({
          to: '/properties/$propertyId/amounts/treatment',
          params: { propertyId },
          search: { year },
        })
      } else {
        void router.navigate({
          to: '/properties/$propertyId/amounts/$kind',
          params: { propertyId, kind: kindSlug(what) },
          search: { year },
        })
      }
    },
    onEditCharge: (chargeId) => {
      void router.navigate({
        to: '/properties/$propertyId/amounts/financing/$chargeId',
        params: { propertyId, chargeId },
        search: { year },
      })
    },
    onAddException: () => {
      void router.navigate({
        to: '/properties/$propertyId/amounts/one-off',
        params: { propertyId },
        search: { year },
      })
    },
    onEditException: (charge, month) => {
      void router.navigate({
        to: '/properties/$propertyId/amounts/one-off',
        params: { propertyId },
        search: { charge, month, year },
      })
    },
    onAddCharge: () => {
      void router.navigate({
        to: '/properties/$propertyId/amounts/financing/new',
        params: { propertyId },
        search: { year },
      })
    },
  }
}
