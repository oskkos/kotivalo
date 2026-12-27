// The menu of a flat's pages beside each of them, from 1200 px (Design
// canvas: "Leveä näyttö 1920 px (#323)"; openspec: navigation, "A flat's
// pages in a menu on wide screens"). Shown by CSS only, so the server and the
// browser render the same page; a narrower window has the page alone.
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import List from '@mui/material/List'
import ListItemButton, {
  type ListItemButtonProps,
} from '@mui/material/ListItemButton'
import { createLink } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { layout, TOUCH_TARGET } from '#/theme/theme'
import { radii } from '#/theme/tokens'
import { FLAT_PAGES, type FlatPageKey } from './flat-pages'

const TextLink = createLink(Link)

/**
 * The router marks every link whose address the page's address starts with,
 * so the flat's details would be current on each page: the menu's own choice
 * replaces the router's mark.
 */
function MenuButton({
  current,
  ...rest
}: ListItemButtonProps<'a'> & { current: boolean }) {
  return (
    <ListItemButton
      component="a"
      {...rest}
      aria-current={current ? 'page' : undefined}
    />
  )
}

const ItemLink = createLink(MenuButton)

function FlatMenu(props: {
  propertyId: string
  current: FlatPageKey | 'none'
  below: ReactNode
}) {
  return (
    <Box
      sx={{
        display: { xs: 'none', lg: 'flex' },
        flexDirection: 'column',
        gap: 1.75,
        position: 'sticky',
        top: 0,
        alignSelf: 'flex-start',
        flexShrink: 0,
        width: layout.flatMenu,
        maxHeight: '100dvh',
        overflowY: 'auto',
        pt: 2,
        pb: 3,
        pl: 2.5,
      }}
    >
      <Box component="nav" aria-label={m.flat_details_pages()}>
        <TextLink
          to="/"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.75,
            minHeight: TOUCH_TARGET,
            px: 1,
            mb: 0.5,
            color: 'text.primary',
            fontSize: 14,
            fontWeight: 800,
            textDecoration: 'none',
          }}
        >
          <svg
            width={18}
            height={18}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 5 L8 12 L15 19" />
          </svg>
          {m.flat_menu_all_flats()}
        </TextLink>
        <List
          disablePadding
          sx={{
            bgcolor: 'background.paper',
            border: `1px solid ${roles.line.card}`,
            borderRadius: `${String(radii.card)}px`,
            p: 1,
          }}
        >
          {FLAT_PAGES.map((page) => {
            const current = page.key === props.current
            return (
              <li key={page.key}>
                <ItemLink
                  to={page.to}
                  params={{ propertyId: props.propertyId }}
                  current={current}
                  sx={{
                    minHeight: TOUCH_TARGET,
                    px: 1.5,
                    borderRadius: '12px',
                    fontSize: 15,
                    fontWeight: current ? 900 : 800,
                    bgcolor: current ? 'tint.lavender' : undefined,
                  }}
                >
                  {page.label()}
                </ItemLink>
              </li>
            )
          })}
        </List>
      </Box>
      {props.below}
    </Box>
  )
}

export function FlatFrame(props: {
  propertyId: string
  /** The menu's item to mark, or undefined for a page without the menu. */
  place: FlatPageKey | 'none' | undefined
  /** Under the menu: the details page's actions. */
  belowMenu?: ReactNode
  children: ReactNode
}) {
  const { place } = props
  return (
    <Box
      sx={(theme) =>
        place === undefined
          ? {}
          : {
              [theme.breakpoints.up('lg')]: {
                display: 'flex',
                maxWidth: layout.column.wide,
                mx: 'auto',
                // A page starts at the menu, whatever its width (Page.tsx).
                '--page-margin-left': '0px',
              },
            }
      }
    >
      {place === undefined ? null : (
        <FlatMenu
          propertyId={props.propertyId}
          current={place}
          below={props.belowMenu}
        />
      )}
      <Box sx={{ flex: 1, minWidth: 0 }}>{props.children}</Box>
    </Box>
  )
}
