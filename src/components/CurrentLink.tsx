// A link that is marked as current by its page and not by the router. The
// router marks every link whose address the page's address starts with, and
// none when the page chose an item by default.
import Link, { type LinkProps } from '@mui/material/Link'
import { createLink } from '@tanstack/react-router'

function CurrentAnchor({ current, ...rest }: LinkProps & { current: boolean }) {
  return <Link {...rest} aria-current={current ? 'true' : undefined} />
}

export const CurrentLink = createLink(CurrentAnchor)
