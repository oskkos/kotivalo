// A QR code for Kotivalo's address, to continue on the phone (spec:
// "Continuing on the phone with a QR code"). It holds the page's origin and
// `/` only, never a session, code or user id. Drawn in the browser: the card
// and the section that show it render only after hydration.
import Box from '@mui/material/Box'
import { encode } from 'uqr'
import { m } from '#/paraglide/messages.js'

/** The modules around the code that scanners need empty (the quiet zone). */
const QUIET_ZONE = 4

/** The address the code holds: the page's origin and `/`, nothing else. */
export function qrAddress(origin: string): string {
  return `${origin}/`
}

/** The dark modules as one SVG path, on a grid of one unit per module. */
export function qrPath(text: string): { size: number; d: string } {
  const qr = encode(text, { border: QUIET_ZONE, ecc: 'M' })
  const parts: string[] = []
  qr.data.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) {
        parts.push(`M${String(x)} ${String(y)}h1v1h-1z`)
      }
    })
  })
  return { size: qr.size, d: parts.join('') }
}

export function QrCode(props: { size?: number }) {
  const { size, d } = qrPath(qrAddress(window.location.origin))
  const width = props.size ?? 160
  return (
    // Scanners need dark modules on a light ground, so both schemes use the
    // roles that are plum and cream in each: the yellow's text colour and the
    // header card's text colour.
    <Box
      component="svg"
      role="img"
      aria-label={m.install_qr_name()}
      viewBox={`0 0 ${String(size)} ${String(size)}`}
      shapeRendering="crispEdges"
      sx={{
        display: 'block',
        flex: 'none',
        width,
        height: width,
        borderRadius: 1,
        bgcolor: 'hero.contrastText',
        color: 'accent.contrastText',
      }}
    >
      <path d={d} fill="currentColor" />
    </Box>
  )
}
