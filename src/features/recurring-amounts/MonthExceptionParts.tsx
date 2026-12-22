// The pieces a one-off month form shares, for a flat's charges and for its
// usage charges (openspec: recurring-amounts, "A one-off charge for a
// month"; usage-charges, "A one-off usage charge for a month"): the header,
// the usual amount, the difference and the save footer.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { formatMoney, formatMoneyChange } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'

function CloseIcon() {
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
      <path d="M6 6 L18 18 M18 6 L6 18" />
    </svg>
  )
}

/** The form's title with the flat's address, an optional link and the close button. */
export function ExceptionHeader(props: {
  titleId: string
  address: string
  onClose: () => void
  /** A link to the charge's own page, under the address. */
  link?: ReactNode
}) {
  return (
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
      <IconButton aria-label={m.amounts_form_close()} onClick={props.onClose}>
        <CloseIcon />
      </IconButton>
      <Stack sx={{ alignItems: 'center', minWidth: 0 }}>
        <Typography
          id={props.titleId}
          variant="h3"
          component="h1"
          sx={{ fontSize: 18, textAlign: 'center' }}
        >
          {m.month_exception_title()}
        </Typography>
        <Typography variant="body2" color="text.secondary" noWrap>
          {props.address}
        </Typography>
        {props.link}
      </Stack>
    </Box>
  )
}

/** The month's usual amount, with what it is made of below it. */
export function UsualAmount(props: { usual?: number; children?: ReactNode }) {
  return (
    <Box
      sx={{
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.input)}px`,
        px: 1.75,
        py: 1.5,
      }}
    >
      <Typography
        variant="body2"
        sx={{ fontWeight: 800 }}
        color="text.secondary"
      >
        {m.month_exception_usual()}
      </Typography>
      <Typography sx={{ fontSize: 22, fontWeight: 900 }}>
        {props.usual === undefined
          ? m.month_exception_no_usual()
          : m.month_exception_usually({ amount: formatMoney(props.usual) })}
      </Typography>
      {props.children}
    </Box>
  )
}

/** The typed amount's difference to the usual one. */
export function Difference(props: { cents: number; usual: number }) {
  return (
    <Box
      role="status"
      sx={{
        bgcolor: roles.tint.yellow,
        borderRadius: `${String(radii.input)}px`,
        px: 1.75,
        py: 1.5,
      }}
    >
      <Typography sx={{ fontWeight: 900 }}>
        {m.month_exception_difference({
          difference: formatMoneyChange(props.cents - props.usual),
        })}
      </Typography>
    </Box>
  )
}

/** The save button at the form's foot. */
export function SaveFooter(props: { submitting: boolean; disabled: boolean }) {
  return (
    <Box
      component="footer"
      sx={{
        px: 2.5,
        pt: 1.5,
        pb: 3.5,
        borderTop: `1px solid ${roles.line.card}`,
      }}
    >
      <Button
        type="submit"
        fullWidth
        loading={props.submitting}
        loadingPosition="start"
        disabled={props.disabled}
        sx={{ minHeight: 56 }}
      >
        {props.submitting ? m.amounts_form_saving() : m.month_exception_save()}
      </Button>
    </Box>
  )
}
