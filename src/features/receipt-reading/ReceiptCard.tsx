// The entry form's receipt card (openspec: receipt-reading, design decision
// 8): the shared file field, the switch for reading the receipt with its
// information or the line that Kotivalo Plus does it, and one status line.
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import { useId, useState, type ComponentProps } from 'react'
import { FileField } from '#/components/form/FileField'
import { PlusLine } from '#/components/PlusMark'
import { ReasonAlert } from '#/components/ReasonAlert'
import { handOver } from '#/features/documents/handoff'
import { AI_PAGES_PER_DAY } from '#/lib/receipt-reading'
import { m } from '#/paraglide/messages.js'
import { TOUCH_TARGET } from '#/theme/theme'
import { readingTile } from './reading-glow'
import type { ReadingStatus } from './useReceiptReading'

const RouterLink = createLink(Link)

/**
 * What the card says about reading: `reads` where it is done for the flat,
 * `plus` where Kotivalo Plus would do it, `off` for an income, an edited
 * entry or when AI is off.
 */
export type ReadingMode = 'off' | 'plus' | 'reads'

type Props = Omit<
  ComponentProps<typeof FileField>,
  'description' | 'fileSx'
> & {
  mode: ReadingMode
  /** The user's choice to have their receipts read. */
  on: boolean
  onTurn: (on: boolean) => void
  status: ReadingStatus
  /** The flat the receipt is for, for the housing charge invoice's link. */
  propertyId: string
}

const INFO = 'M12 3 a9 9 0 1 0 0 18 a9 9 0 1 0 0 -18 M12 11 V16.5 M12 7.6 V7.7'
const SPARKLES =
  'M10 4 C10.6 8.4 12.6 10.4 17 11 C12.6 11.6 10.6 13.6 10 18 C9.4 13.6 7.4 11.6 3 11 C7.4 10.4 9.4 8.4 10 4 Z M18.5 3 V8 M16 5.5 H21 M18.5 16 V20 M16.5 18 H20.5'

function Icon(props: { path: string; size: number }) {
  return (
    <svg
      width={props.size}
      height={props.size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d={props.path} />
    </svg>
  )
}

/** What reading a receipt or a charge invoice does and who does it. */
export function ReadingInfo() {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  const close = () => {
    setOpen(false)
  }
  return (
    <>
      <IconButton
        aria-label={m.receipt_reading_info()}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true)
        }}
        sx={{ width: TOUCH_TARGET, height: TOUCH_TARGET }}
      >
        <Icon path={INFO} size={20} />
      </IconButton>
      <Dialog open={open} onClose={close} aria-labelledby={titleId}>
        <DialogTitle
          id={titleId}
          sx={{ fontSize: 20, fontWeight: 900, lineHeight: 1.3 }}
        >
          {m.receipt_reading_info()}
        </DialogTitle>
        <DialogContent>
          <Stack sx={{ gap: 1.5, alignItems: 'flex-start' }}>
            <Typography>{m.receipt_reading_info_what()}</Typography>
            <Typography>{m.receipt_reading_info_charges()}</Typography>
            <Typography>{m.receipt_reading_info_who()}</Typography>
            <Typography>
              {m.receipt_reading_info_limit({
                pages: String(AI_PAGES_PER_DAY),
              })}
            </Typography>
            <Typography>{m.receipt_reading_info_off()}</Typography>
            {/* A new tab, so the entry being written stays. */}
            <Link
              href="/privacy"
              target="_blank"
              rel="noopener"
              sx={{ fontWeight: 800 }}
            >
              {m.legal_privacy_link()}
            </Link>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={close}>
            {m.receipt_reading_info_close()}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

/** The switch that turns reading off and on, and the information about it. */
export function ReadingSwitch(props: {
  /** The switch's label: receipts' by default. */
  label?: string
  on: boolean
  disabled: boolean
  onChange: (on: boolean) => void
}) {
  const id = useId()
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5 }}>
      <Stack
        direction="row"
        component="label"
        htmlFor={id}
        sx={{ alignItems: 'center', gap: 0.75, minHeight: TOUCH_TARGET }}
      >
        <Icon path={SPARKLES} size={20} />
        <Typography component="span" variant="body2" sx={{ fontWeight: 800 }}>
          {props.label ?? m.receipt_reading_switch()}
        </Typography>
      </Stack>
      <ReadingInfo />
      <Switch
        checked={props.on}
        disabled={props.disabled}
        onChange={(event) => {
          props.onChange(event.target.checked)
        }}
        slotProps={{ input: { id } }}
        sx={{ ml: 'auto' }}
      />
    </Stack>
  )
}

/** The status line's text, or nothing. */
function statusText(status: ReadingStatus): string | undefined {
  switch (status.name) {
    // `demo` is told by an alert of its own.
    case 'idle':
    case 'demo':
      return undefined
    case 'reading':
      return m.receipt_reading_reading()
    case 'done':
      return m.receipt_reading_done()
    case 'failed':
      return m.receipt_reading_unavailable()
    case 'limit':
      return status.returns.day === 'today'
        ? m.receipt_reading_limit_today({ time: status.returns.time })
        : m.receipt_reading_limit_tomorrow({ time: status.returns.time })
    case 'too_large':
      return m.receipt_reading_too_large()
    case 'nothing':
      return m.receipt_reading_nothing()
    case 'other':
      return m.receipt_reading_other()
    case 'housing_charge':
      return m.receipt_reading_housing_charge()
  }
}

function Status(props: {
  status: ReadingStatus
  propertyId: string
  /** The chosen file, handed to the new document page by the link. */
  file: File | undefined
}) {
  const text = statusText(props.status)
  return (
    // Always there while reading is offered, so a screen reader hears the
    // text that appears in it.
    <Stack role="status" sx={{ gap: 0.5 }}>
      {text === undefined ? null : (
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          {props.status.name === 'reading' ? (
            <CircularProgress size={18} thickness={6} aria-hidden="true" />
          ) : null}
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {text}
          </Typography>
        </Stack>
      )}
      {props.status.name === 'demo' ? (
        <ReasonAlert reason="demo_no_ai" />
      ) : null}
      {props.status.name === 'housing_charge' ? (
        <RouterLink
          to="/properties/$propertyId/documents/new"
          params={{ propertyId: props.propertyId }}
          search={{ kind: 'housing_company', category: 'charges' }}
          onClick={() => {
            if (props.file) {
              handOver(props.propertyId, props.file)
            }
          }}
          sx={{ fontWeight: 800, alignSelf: 'flex-start' }}
        >
          {m.receipt_reading_housing_charge_link()}
        </RouterLink>
      ) : null}
    </Stack>
  )
}

export function ReceiptCard({
  mode,
  on,
  onTurn,
  status,
  propertyId,
  ...file
}: Props) {
  return (
    <Stack sx={{ gap: 0.75 }}>
      <FileField
        {...file}
        fileSx={status.name === 'reading' ? readingTile : undefined}
        description={
          mode === 'reads' ? (
            <ReadingSwitch
              on={on}
              disabled={file.submitting}
              onChange={onTurn}
            />
          ) : mode === 'plus' ? (
            <PlusLine>{m.receipt_reading_plus()}</PlusLine>
          ) : null
        }
      />
      {/* Also without Plus: a reading goes on when the flat is changed. */}
      {mode === 'reads' || (mode === 'plus' && status.name !== 'idle') ? (
        <Status status={status} propertyId={propertyId} file={file.file} />
      ) : null}
    </Stack>
  )
}
