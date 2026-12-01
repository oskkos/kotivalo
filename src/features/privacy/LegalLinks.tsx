// The links to the privacy notice and the terms of use (openspec: privacy).
// `from` is the page they are on, so the notice's back link returns to it.
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import { m } from '#/paraglide/messages.js'

interface Props {
  /** The current path, e.g. `/account`. */
  from: string
  /** Centre the links, as under the sign-in form. */
  centered?: boolean
}

export function LegalLinks({ from, centered = false }: Props) {
  const query = `?from=${encodeURIComponent(from)}`
  return (
    <Stack
      direction="row"
      sx={{
        gap: 2,
        flexWrap: 'wrap',
        justifyContent: centered ? 'center' : 'flex-start',
      }}
    >
      <Link href={`/privacy${query}`} sx={{ fontWeight: 800 }}>
        {m.legal_privacy_link()}
      </Link>
      <Link href={`/terms${query}`} sx={{ fontWeight: 800 }}>
        {m.legal_terms_link()}
      </Link>
    </Stack>
  )
}
