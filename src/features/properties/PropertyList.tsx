// The flats list, the home page (Design canvas: "Asunnot"): the header, the
// title with the count, and a card per flat. Owners, the tenancy and rent
// statuses and this month's rent summary come from their own features
// through the slots.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { cardGridColumns } from '#/components/card-grid'
import { Logo, LogoMark } from '#/components/Logo'
import { formatArea, formatDate } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { layout } from '#/theme/theme'
import type { ArchivedProperty, Property } from './property'
import { ownershipLine, type CardOwner } from './ownership-line'
import { roomCountLabel } from './room-count'
import { Page } from '#/components/Page'

interface Props {
  properties: readonly Property[]
  /** The current owners by flat id, for each card's ownership line. */
  owners?: Readonly<Record<string, readonly CardOwner[]>>
  /** Each card's tenancy status by flat id, e.g. a chip. */
  statuses?: Readonly<Record<string, ReactNode>>
  /** Each card's rent status by flat id, next to the tenancy status. */
  rentStatuses?: Readonly<Partial<Record<string, ReactNode>>>
  /** Each card's plan by flat id, e.g. a read-only chip. */
  planChips?: Readonly<Partial<Record<string, ReactNode>>>
  /** This month's rent summary, above the notices and the list. */
  summary?: ReactNode
  /**
   * What needs attention (openspec: attention): the card under the summary in
   * the right column from `lg`, the row under the summary in a narrower
   * window. Absent when nothing needs attention.
   */
  attention?: { card: ReactNode; row: ReactNode }
  /** The bottom navigation bar. */
  bottomNav?: ReactNode
  /** Shown above the list or the empty state, e.g. flat invitations. */
  notices?: ReactNode
  /** The flats the user has archived, in a section after the list. */
  archived?: readonly ArchivedProperty[]
  /** After the flats, before the archived ones; never on the empty list. */
  install?: ReactNode
}

function PlusIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5 V19 M5 12 H19" />
    </svg>
  )
}

export function PropertyCard({
  property,
  owners = [],
  status,
  rentStatus,
  planChip,
  archivedOn,
}: {
  property: Property
  /** For an archived flat's card, in place of the statuses. */
  archivedOn?: string
  owners?: readonly CardOwner[] | undefined
  /** The tenancy status, e.g. a chip. */
  status?: ReactNode
  /** This month's rent status, e.g. a chip. */
  rentStatus?: ReactNode
  /** The user's plan on the flat, e.g. a read-only chip. */
  planChip?: ReactNode
}) {
  const ownership = ownershipLine(owners)
  return (
    <Link
      to="/properties/$propertyId"
      params={{ propertyId: property.id }}
      style={{ display: 'block', color: 'inherit', textDecoration: 'none' }}
    >
      <Box
        sx={{
          display: 'flex',
          // In the grid every card of a row is as tall as the tallest, with
          // its content at the top.
          height: '100%',
          alignItems: { xs: 'center', sm: 'flex-start' },
          gap: 1.75,
          p: 1.75,
          bgcolor: 'background.paper',
          border: `1px solid ${roles.line.card}`,
          borderRadius: `${String(radii.card)}px`,
        }}
      >
        <Box
          sx={{
            width: 56,
            height: 56,
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '18px',
            bgcolor: roles.tint.yellow,
          }}
        >
          <LogoMark size={34} />
        </Box>
        <Stack sx={{ minWidth: 0 }}>
          <Typography variant="subtitle1" component="span">
            {property.streetAddress}
          </Typography>
          <Typography variant="body2" component="span" color="text.secondary">
            {m.property_card_details({
              city: property.city,
              rooms: roomCountLabel(property.roomCount),
              area: formatArea(property.floorArea),
            })}
          </Typography>
          {ownership === '' ? null : (
            <Typography
              variant="caption"
              component="span"
              color="text.secondary"
              sx={{ fontWeight: 800 }}
            >
              {ownership}
            </Typography>
          )}
          {archivedOn === undefined ? null : (
            <Typography
              variant="caption"
              component="span"
              color="text.secondary"
              sx={{ fontWeight: 800 }}
            >
              {m.property_archived_on({ date: formatDate(archivedOn) })}
            </Typography>
          )}
          {status || rentStatus || planChip ? (
            <Stack
              direction="row"
              sx={{
                alignItems: 'center',
                columnGap: 1,
                rowGap: 0.5,
                flexWrap: 'wrap',
                mt: 0.5,
              }}
            >
              {planChip}
              {status}
              {rentStatus}
            </Stack>
          ) : null}
        </Stack>
      </Box>
    </Link>
  )
}

/** The flat cards in a grid (spec: layout, "The flats grid on wide screens"). */
const cardGrid = {
  display: 'grid',
  gridTemplateColumns: cardGridColumns,
  gap: 1.25,
  m: 0,
  p: 0,
  listStyle: 'none',
  '& > li > *': { height: '100%' },
} as const

/** The archived flats, closed at first (spec: "Archived flats on the flats list"). */
function ArchivedSection(props: { flats: readonly ArchivedProperty[] }) {
  const [open, setOpen] = useState(false)
  return (
    <Stack component="section" sx={{ gap: 1.25, mt: 1 }}>
      <Button
        variant="text"
        color="inherit"
        aria-expanded={open}
        aria-controls="archived-flats"
        onClick={() => {
          setOpen((was) => !was)
        }}
        sx={{ alignSelf: 'flex-start', color: 'text.secondary' }}
        endIcon={
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ transform: open ? 'rotate(180deg)' : undefined }}
          >
            <path d="M6 9 L12 15 L18 9" />
          </svg>
        }
      >
        {m.properties_archived({ count: props.flats.length })}
      </Button>
      {open ? (
        <Stack id="archived-flats" component="ul" sx={cardGrid}>
          {props.flats.map((flat) => (
            <li key={flat.id}>
              <PropertyCard property={flat} archivedOn={flat.archivedOn} />
            </li>
          ))}
        </Stack>
      ) : null}
    </Stack>
  )
}

/** No flats yet: what Kotivalo is for, and the way to the first flat. */
function EmptyState() {
  return (
    <Stack
      sx={{
        alignItems: 'center',
        gap: 1,
        px: 3,
        py: 4,
        textAlign: 'center',
        border: `1.5px dashed ${roles.line.dashed}`,
        borderRadius: `${String(radii.card)}px`,
      }}
    >
      <LogoMark size={72} />
      <Typography variant="h3" component="h2" sx={{ mt: 1 }}>
        {m.properties_empty_title()}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {m.properties_empty_text()}
      </Typography>
      <Button
        component={Link}
        to="/properties/new"
        color="accent"
        startIcon={<PlusIcon />}
        sx={{ mt: 1.5 }}
      >
        {m.property_add()}
      </Button>
    </Stack>
  )
}

function Header(): ReactNode {
  return (
    <Stack
      component="header"
      direction="row"
      sx={{
        alignItems: 'center',
        justifyContent: 'space-between',
        pl: 2.5,
        pr: 1.5,
        pt: 2,
        pb: 0.5,
        // From `lg` the logo is in the side navigation and the button beside
        // the title.
        display: { lg: 'none' },
      }}
    >
      <Logo size={28} />
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        <IconButton
          component={Link}
          to="/properties/new"
          aria-label={m.property_add()}
          sx={{
            border: `1.5px solid ${roles.line.control}`,
            bgcolor: 'background.paper',
          }}
        >
          <PlusIcon />
        </IconButton>
      </Stack>
    </Stack>
  )
}

export function PropertyList({
  properties,
  owners = {},
  statuses = {},
  rentStatuses = {},
  planChips = {},
  summary,
  attention,
  bottomNav,
  notices,
  archived = [],
  install,
}: Props) {
  return (
    <Page
      width="wide"
      sx={{ maxWidth: { xs: layout.column.list, lg: layout.column.wide } }}
    >
      <Header />
      <Stack
        component="main"
        sx={{ flex: 1, gap: 1.75, px: 2.5, pt: { xs: 1, lg: 2 }, pb: 4 }}
      >
        <Stack
          direction="row"
          sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
        >
          <Stack>
            <Typography variant="h1">{m.properties_title()}</Typography>
            {properties.length === 0 ? null : (
              <Typography variant="body2" color="text.secondary">
                {m.properties_count({ count: properties.length })}
              </Typography>
            )}
          </Stack>
          {/* The empty state has this button of its own. */}
          {properties.length === 0 ? null : (
            <Button
              component={Link}
              to="/properties/new"
              startIcon={<PlusIcon />}
              sx={{ display: { xs: 'none', lg: 'inline-flex' } }}
            >
              {m.property_add()}
            </Button>
          )}
        </Stack>
        {/* The month's rent and what needs attention are first on a phone and
            in a column beside the flats from `lg`; with neither, the flats
            have the whole width. */}
        <Box
          sx={{
            display: { xs: 'flex', lg: 'grid' },
            flexDirection: 'column',
            gridTemplateColumns:
              summary || attention ? 'minmax(0, 1fr) 340px' : 'minmax(0, 1fr)',
            alignItems: { lg: 'start' },
            gap: { xs: 1.75, lg: 2.5 },
          }}
        >
          {summary || attention ? (
            <Stack
              sx={{ gridColumn: 2, gridRow: 1, gap: { xs: 1.75, lg: 2.5 } }}
            >
              {summary}
              {attention?.card}
              {attention?.row}
            </Stack>
          ) : null}
          <Stack sx={{ gridColumn: 1, gridRow: 1, gap: 1.75, minWidth: 0 }}>
            {notices}
            {properties.length === 0 ? (
              <EmptyState />
            ) : (
              <Stack component="ul" sx={cardGrid}>
                {properties.map((property) => (
                  <li key={property.id}>
                    <PropertyCard
                      property={property}
                      owners={owners[property.id]}
                      status={statuses[property.id]}
                      rentStatus={rentStatuses[property.id]}
                      planChip={planChips[property.id]}
                    />
                  </li>
                ))}
              </Stack>
            )}
            {properties.length === 0 ? null : install}
            {archived.length === 0 ? null : (
              <ArchivedSection flats={archived} />
            )}
          </Stack>
        </Box>
      </Stack>
      {bottomNav}
    </Page>
  )
}
