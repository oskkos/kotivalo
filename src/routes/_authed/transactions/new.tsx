// The new entry form (openspec: transactions, "Logging an entry", "New entry
// from the bottom bar"). With `?propertyId` (from a flat's Entries page) the
// flat is fixed; without it the user picks one of the flats they own.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { useSyncExternalStore } from 'react'
import { z } from 'zod'
import { sortByStreetAddress } from '#/features/properties/property'
import { getNewTransactionOptions } from '#/features/transactions/functions'
import { TransactionForm } from '#/features/transactions/TransactionForm'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { Page } from '#/components/Page'

/** The flat last used for an entry on this device: a convenience only. */
const LAST_FLAT_KEY = 'kotivalo_last_entry_property'

function lastFlat(): string | undefined {
  try {
    return localStorage.getItem(LAST_FLAT_KEY) ?? undefined
  } catch {
    return undefined
  }
}

/** The remembered flat changes only by this page's own save. */
const noSubscription = () => () => undefined

function rememberFlat(id: string) {
  try {
    localStorage.setItem(LAST_FLAT_KEY, id)
  } catch {
    // Storage may be blocked; the choice just isn't remembered.
  }
}

export const Route = createFileRoute('/_authed/transactions/new')({
  validateSearch: z.object({ propertyId: z.string().max(64).optional() }),
  loaderDeps: ({ search }) => ({ propertyId: search.propertyId }),
  loader: ({ deps }) =>
    getNewTransactionOptions({ data: { propertyId: deps.propertyId } }),
  head: () => ({ meta: [{ title: m.transactions_new_page_title() }] }),
  component: NewTransactionRoute,
})

function Explanation(props: { title: string; text: string; noFlats: boolean }) {
  return (
    <Page width="form" sx={{ gap: 2 }}>
      {/* The entry form's header, so the page can be closed like the form
          (#109: without it the page was a dead end). */}
      <Box
        component="header"
        sx={{
          display: 'grid',
          gridTemplateColumns: '44px 1fr 44px',
          alignItems: 'center',
          px: 1.5,
          pt: 2,
          pb: 0.5,
        }}
      >
        <IconButton component={Link} to="/" aria-label={m.transactions_close()}>
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6 L18 18 M18 6 L6 18" />
          </svg>
        </IconButton>
        <Typography
          variant="h3"
          component="p"
          sx={{ fontSize: 18, textAlign: 'center' }}
        >
          {m.transactions_new()}
        </Typography>
      </Box>
      <Stack
        component="main"
        sx={{
          mx: 2.5,
          bgcolor: 'background.paper',
          border: `1px solid ${roles.line.card}`,
          borderRadius: `${String(radii.card)}px`,
          px: 2.5,
          py: 3,
          gap: 1.25,
          textAlign: 'center',
        }}
      >
        <Typography variant="h3" component="h1" sx={{ fontSize: 17 }}>
          {props.title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {props.text}
        </Typography>
      </Stack>
      {props.noFlats ? (
        <Button
          component={Link}
          to="/properties/new"
          sx={{ mx: 2.5, minHeight: 56, borderRadius: 999 }}
        >
          {m.property_add()}
        </Button>
      ) : (
        <Button
          component={Link}
          to="/"
          variant="outlined"
          sx={{ mx: 2.5, minHeight: 56, borderRadius: 999 }}
        >
          {m.property_back_to_list()}
        </Button>
      )}
    </Page>
  )
}

function NewTransactionRoute() {
  const options = Route.useLoaderData()
  const router = useRouter()
  const owned = sortByStreetAddress(options.owned, getLocale())
  // Also an archived flat: it is left out of the choice only.
  const fixed = options.fixed ?? undefined
  // The server can't see this device's storage: hydration uses the server's
  // value, then the page renders again with the remembered flat.
  const remembered = useSyncExternalStore(
    noSubscription,
    lastFlat,
    () => undefined,
  )
  if (owned.length === 0 && !fixed) {
    if (options.ownsReadOnly) {
      return (
        <Explanation
          noFlats={false}
          title={m.transactions_read_only_title()}
          text={m.transactions_read_only_text()}
        />
      )
    }
    if (options.ownsArchived) {
      return (
        <Explanation
          noFlats={false}
          title={m.transactions_archived_only_title()}
          text={m.transactions_archived_only_text()}
        />
      )
    }
    if (options.recordsReadOnly) {
      // The member has the right; the owners' plan is what blocks them.
      return (
        <Explanation
          noFlats={false}
          title={m.plus_band_title()}
          text={m.plus_band_owners_text()}
        />
      )
    }
    return options.hasFlats ? (
      <Explanation
        noFlats={false}
        title={m.transactions_member_only_title()}
        text={m.transactions_member_only_text()}
      />
    ) : (
      <Explanation
        noFlats
        title={m.transactions_no_flats_title()}
        text={m.transactions_no_flats_text()}
      />
    )
  }
  // fixed is set or owned has at least one flat here.
  const initial =
    fixed ?? owned.find((flat) => flat.id === remembered) ?? owned[0]
  return (
    <TransactionForm
      // The form keeps its own flat; a remembered flat found after mount
      // starts it again with that flat.
      key={initial.id}
      flats={fixed ? [fixed] : owned}
      initialFlatId={initial.id}
      pickFlat={!fixed}
      today={options.today}
      receiptReading={
        options.aiOn
          ? { readable: options.readable, on: options.readingOn }
          : undefined
      }
      onClose={() => {
        if (fixed) {
          void router.navigate({
            to: '/properties/$propertyId/transactions',
            params: { propertyId: fixed.id },
          })
        } else {
          void router.navigate({ to: '/' })
        }
      }}
      onSaved={async (saved) => {
        rememberFlat(saved.propertyId)
        await router.invalidate()
        await router.navigate({
          to: '/properties/$propertyId/transactions',
          params: { propertyId: saved.propertyId },
          search: { year: Number(saved.date.slice(0, 4)) },
        })
      }}
    />
  )
}
