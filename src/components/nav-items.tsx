// What the bottom bar and the side navigation share, so both look the same:
// the icons, the New entry button's look and the current section by path.
import { roles } from '#/theme/roles'

export type NavPage = 'flats' | 'statistics' | 'year-summary' | 'account'
export type NavSection = NavPage | 'new-entry'

/**
 * The section a path is in (spec: "The side navigation on wide screens"):
 * New entry, Taxes (the year summary and a flat's form 7H page), Statistics,
 * Account, and Flats for everything else.
 */
export function sectionFor(pathname: string): NavSection {
  if (pathname === '/transactions/new') {
    return 'new-entry'
  }
  if (pathname === '/year-summary' || pathname.startsWith('/year-summary/')) {
    return 'year-summary'
  }
  if (pathname === '/statistics') {
    return 'statistics'
  }
  if (pathname === '/account' || pathname === '/account/whats-new') {
    return 'account'
  }
  return 'flats'
}

export function NavIcon(props: { children: React.ReactNode; size?: number }) {
  const size = props.size ?? 24
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {props.children}
    </svg>
  )
}

export function FlatsIcon() {
  return (
    <NavIcon>
      <path d="M3 11 L12 4 L21 11" />
      <path d="M5.5 9.5 V20 H18.5 V9.5" />
    </NavIcon>
  )
}

export function TaxesIcon() {
  return (
    <NavIcon>
      <path d="M7 3 H14 L19 8 V21 H7 Z" />
      <path d="M14 3 V8 H19" />
      <path d="M10 13 H16 M10 17 H14" />
    </NavIcon>
  )
}

export function StatisticsIcon() {
  return (
    <NavIcon>
      <path d="M4 20 H20" />
      <path d="M7 20 V12 M12 20 V5 M17 20 V9" />
    </NavIcon>
  )
}

export function AccountIcon() {
  return (
    <NavIcon>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20 a8 8 0 0 1 16 0" />
    </NavIcon>
  )
}

export function EntryIcon() {
  return (
    <NavIcon size={26}>
      <path d="M6 3 H18 V21 L15.5 19.5 L13 21 L11 19.5 L8.5 21 L6 19.5 Z" />
      <path d="M9.5 8 H14.5 M9.5 12 H14.5 M9.5 16 H12" />
    </NavIcon>
  )
}

/** The round yellow New entry button. */
export const newEntryButtonSx = {
  justifySelf: 'center',
  width: 56,
  height: 56,
  borderRadius: '28px',
  bgcolor: roles.accent.main,
  color: roles.accent.contrastText,
  boxShadow: '0 4px 12px rgba(43,27,61,0.18)',
} as const
