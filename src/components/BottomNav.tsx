// The bottom navigation bar on the main pages (Design canvas: "Alapalkki",
// VerotAsunnot; openspec: navigation): Flats · New entry · Taxes · Account.
// Statistics joins it when its page exists. Forms, a flat's subpages and a
// flat's form 7H page don't show it. From 900 px the side navigation
// (SideNav.tsx) takes its place.
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { Link } from '@tanstack/react-router'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { layout } from '#/theme/theme'
import {
  AccountIcon,
  EntryIcon,
  FlatsIcon,
  newEntryButtonSx,
  TaxesIcon,
  type NavPage,
} from './nav-items'

export type { NavPage }

function Tab(props: {
  to: '/' | '/year-summary' | '/account'
  current: boolean
  label: string
  icon: React.ReactNode
}) {
  return (
    <ButtonBase
      component={Link}
      to={props.to}
      aria-current={props.current ? 'page' : undefined}
      sx={{
        flexDirection: 'column',
        gap: 0.25,
        minHeight: 52,
        borderRadius: '14px',
        color: props.current ? roles.text.primary : roles.text.subtle,
        fontFamily: 'inherit',
      }}
    >
      {props.icon}
      <Typography
        component="span"
        sx={{ fontSize: 12, fontWeight: props.current ? 900 : 800 }}
      >
        {props.label}
      </Typography>
    </ButtonBase>
  )
}

export function BottomNav({ current }: { current: NavPage }) {
  return (
    <Box
      component="nav"
      aria-label={m.nav_label()}
      sx={{
        position: 'sticky',
        bottom: 0,
        mt: 'auto',
        display: { xs: 'block', md: 'none' },
        bgcolor: 'background.paper',
        borderTop: `1px solid ${roles.line.card}`,
        px: 3,
        pt: 1,
        pb: 3.25,
      }}
    >
      {/* The bar is as wide as the page; on a tablet its four items stay
          together in the middle, within the form column's width. */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          alignItems: 'center',
          maxWidth: layout.column.form,
          mx: 'auto',
        }}
      >
        <Tab
          to="/"
          current={current === 'flats'}
          label={m.properties_title()}
          icon={<FlatsIcon />}
        />
        <ButtonBase
          component={Link}
          to="/transactions/new"
          aria-label={m.transactions_new()}
          sx={newEntryButtonSx}
        >
          <EntryIcon />
        </ButtonBase>
        <Tab
          to="/year-summary"
          current={current === 'year-summary'}
          label={m.nav_taxes()}
          icon={<TaxesIcon />}
        />
        <Tab
          to="/account"
          current={current === 'account'}
          label={m.account_title()}
          icon={<AccountIcon />}
        />
      </Box>
    </Box>
  )
}
