// The side navigation on wide screens (Design canvas: "Leveä näyttö (#74)";
// openspec: navigation, "The side navigation on wide screens"): the logo, New
// entry, Flats, Taxes, Statistics and Account in a column at the left edge, on every
// signed-in page but the welcome page. Shown from 900 px only, by CSS, so the
// server and the browser render the same page and narrower windows have one
// navigation (the bottom bar) in the accessibility tree.
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { Link } from '@tanstack/react-router'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { layout } from '#/theme/theme'
import { LogoMark } from './Logo'
import {
  AccountIcon,
  EntryIcon,
  FlatsIcon,
  newEntryButtonSx,
  sectionFor,
  StatisticsIcon,
  TaxesIcon,
} from './nav-items'
import { NewsText, WithNewsDot } from './NewsDot'
import { useHasNews } from './use-news'

function Item(props: {
  to: '/' | '/statistics' | '/year-summary' | '/account'
  current: boolean
  label: string
  icon: React.ReactNode
  /** Shows the dot for what is new. */
  news?: boolean
}) {
  return (
    <ButtonBase
      component={Link}
      to={props.to}
      aria-current={props.current ? 'page' : undefined}
      sx={{
        flexDirection: 'column',
        gap: 0.25,
        width: '100%',
        minHeight: 60,
        borderRadius: '14px',
        color: props.current ? roles.text.primary : roles.text.subtle,
        bgcolor: props.current ? 'tint.lavender' : undefined,
        fontFamily: 'inherit',
      }}
    >
      <WithNewsDot news={props.news ?? false}>{props.icon}</WithNewsDot>
      <Typography
        component="span"
        sx={{ fontSize: 12, fontWeight: props.current ? 900 : 800 }}
      >
        {props.label}
        {props.news ? <NewsText /> : null}
      </Typography>
    </ButtonBase>
  )
}

export function SideNav({ pathname }: { pathname: string }) {
  const section = sectionFor(pathname)
  const news = useHasNews()
  return (
    <Box
      component="nav"
      aria-label={m.nav_label()}
      sx={{
        display: { xs: 'none', md: 'flex' },
        flexDirection: 'column',
        alignItems: 'center',
        gap: 1,
        position: 'sticky',
        top: 0,
        flexShrink: 0,
        width: layout.sideNav,
        height: '100dvh',
        px: 1.25,
        py: 2.5,
        bgcolor: 'background.paper',
        borderRight: `1px solid ${roles.line.card}`,
      }}
    >
      {/* The logo opens the flats list as Flats does, so it is left out of
          the tab order and the accessibility tree: one link per place. */}
      <ButtonBase
        component={Link}
        to="/"
        tabIndex={-1}
        aria-hidden="true"
        sx={{ borderRadius: '14px', p: 0.5, mb: 1.5 }}
      >
        <LogoMark size={40} />
      </ButtonBase>
      <ButtonBase
        component={Link}
        to="/transactions/new"
        aria-label={m.transactions_new()}
        aria-current={section === 'new-entry' ? 'page' : undefined}
        sx={[
          newEntryButtonSx,
          { flexShrink: 0, mb: 1.5 },
          section === 'new-entry'
            ? { outline: `2px solid ${roles.text.primary}`, outlineOffset: 3 }
            : {},
        ]}
      >
        <EntryIcon />
      </ButtonBase>
      <Item
        to="/"
        current={section === 'flats'}
        label={m.properties_title()}
        icon={<FlatsIcon />}
      />
      <Item
        to="/statistics"
        current={section === 'statistics'}
        label={m.nav_statistics()}
        icon={<StatisticsIcon />}
      />
      <Item
        to="/year-summary"
        current={section === 'year-summary'}
        label={m.nav_taxes()}
        icon={<TaxesIcon />}
      />
      <Item
        to="/account"
        current={section === 'account'}
        label={m.account_title()}
        icon={<AccountIcon />}
        news={news}
      />
    </Box>
  )
}
