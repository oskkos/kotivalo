import Button from '@mui/material/Button'
import {
  createFileRoute,
  createLink,
  notFound,
  useRouter,
} from '@tanstack/react-router'
import { NotFoundView } from '#/components/NotFoundView'
import { z } from 'zod'
import {
  getTransaction,
  getTransactions,
} from '#/features/transactions/functions'
import { categorySearch } from '#/features/transactions/schemas'
import { TransactionsPage } from '#/features/transactions/TransactionsPage'
import type { TransactionCategory } from '#/server/db/schema'
import { TransactionDetails } from '#/features/transactions/TransactionDetails'
import { m } from '#/paraglide/messages.js'

export const Route = createFileRoute(
  '/_authed/properties/$propertyId/transactions/$transactionId/',
)({
  // The category chosen in the table beside the details on wide screens.
  validateSearch: z.object({ category: categorySearch }),
  loader: async ({ params }) => {
    const result = await getTransaction({
      data: {
        propertyId: params.propertyId,
        transactionId: params.transactionId,
      },
    })
    if (!result.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    // The entries of its year, which wide screens show beside it.
    const view = await getTransactions({
      data: {
        propertyId: params.propertyId,
        year: Number(result.entry.date.slice(0, 4)),
      },
    })
    if (!view.ok) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
    return { ...result, view }
  },
  head: () => ({ meta: [{ title: m.transactions_details_page_title() }] }),
  component: TransactionRoute,
  notFoundComponent: () => (
    <NotFoundView
      title={m.reason_transaction_not_found_title()}
      text={m.reason_transaction_not_found()}
      backLabel={m.property_back_to_list()}
    />
  ),
})

const ButtonLink = createLink(Button)

function TransactionRoute() {
  const { entry, property, role, canRecord, loggedByYou, view } =
    Route.useLoaderData()
  const { category } = Route.useSearch()
  const router = useRouter()
  const toList = (year: number, resetScroll = true) => {
    void router.navigate({
      to: '/properties/$propertyId/transactions',
      params: { propertyId: property.id },
      search: { year, category },
      resetScroll,
    })
  }
  const toEntry = (
    transactionId: string,
    chosen: TransactionCategory | undefined,
  ) => {
    void router.navigate({
      to: '/properties/$propertyId/transactions/$transactionId',
      params: { propertyId: property.id, transactionId },
      search: { category: chosen },
      resetScroll: false,
    })
  }
  return (
    <TransactionsPage
      view={view}
      onBack={() => {
        toList(view.year)
      }}
      onYear={(year) => {
        toList(year)
      }}
      category={category}
      onCategory={(chosen) => {
        if (chosen === undefined || chosen === entry.category) {
          toEntry(entry.id, chosen)
          return
        }
        // The entry has no row in that category, so its details close.
        void router.navigate({
          to: '/properties/$propertyId/transactions',
          params: { propertyId: property.id },
          search: { year: view.year, category: chosen },
          resetScroll: false,
        })
      }}
      onEntry={(id) => {
        toEntry(id, category)
      }}
      selected={{
        id: entry.id,
        details: (
          <TransactionDetails
            entry={entry}
            property={property}
            role={role}
            canRecord={canRecord}
            loggedByYou={loggedByYou}
            editAction={
              <ButtonLink
                to="/properties/$propertyId/transactions/$transactionId/edit"
                params={{ propertyId: property.id, transactionId: entry.id }}
                search={{ category }}
                variant="contained"
                sx={{ minHeight: 52, borderRadius: 999 }}
              >
                {m.transactions_edit()}
              </ButtonLink>
            }
            onBack={() => {
              toList(view.year)
            }}
            onClose={() => {
              toList(view.year, false)
            }}
          />
        ),
      }}
    />
  )
}
