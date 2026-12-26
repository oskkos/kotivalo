// The page that corrects a paper's summary (openspec: charge-invoice-reading,
// "Correcting a paper's summary"): each point's text and status, each date's
// day, time and description, and *Poista* for any of them. Nothing can be
// added, and the page numbers are shown and not changed. Saving stores the
// changes and the removals at once; the flat's data stays as it is.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm, useSelector } from '@tanstack/react-form'
import { useEffect, useState } from 'react'
import { ChoiceField } from '#/components/form/ChoiceField'
import { TextField } from '#/components/form/TextField'
import { Page } from '#/components/Page'
import { ReasonAlert } from '#/components/ReasonAlert'
import { clientLog } from '#/lib/client-log'
import { formatDate, formatTime } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { AlertReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { pointLabel } from './describe'
import { saveSummaryCorrections } from './functions'
import { summaryFields, type SummaryFields } from './schemas'
import { POINT_STATUSES, type StoredReading } from './stored-reading'

interface Props {
  propertyId: string
  documentId: string
  documentName: string
  streetAddress: string
  reading: StoredReading
  /** The version of the reading, sent back with the corrections. */
  version: string
  onClose: () => void
  /** After saving: reload and show the document. */
  onSaved: () => Promise<void>
}

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
  px: 2,
  py: 1.75,
} as const

const CLOSE = 'M6 6 L18 18 M18 6 L6 18'
const SAVE_ID = 'summary-save'

const removeId = (kind: 'point' | 'date', index: number) =>
  `summary-remove-${kind}-${String(index)}`

export function SummaryCorrections(props: Props) {
  const { reading } = props
  const points = reading.summary ?? []
  const dates = reading.dates ?? []
  const [alert, setAlert] = useState<AlertReason>()
  const [focus, setFocus] = useState<string>()

  const form = useForm({
    defaultValues: {
      points: points.map((point, index) => ({
        index,
        text: point.text,
        status: point.status,
      })),
      dates: dates.map((date, index) => ({
        index,
        date: formatDate(date.date),
        time: date.time === null ? '' : formatTime(date.time),
        what: date.what,
      })),
    } satisfies SummaryFields,
    validators: { onChange: summaryFields },
    onSubmit: async ({ value }) => {
      setAlert(undefined)
      try {
        const result = await saveSummaryCorrections({
          data: {
            propertyId: props.propertyId,
            documentId: props.documentId,
            version: props.version,
            points: value.points,
            dates: value.dates,
          },
        })
        if (result.ok) {
          await props.onSaved()
          return
        }
        setAlert(result.reason)
      } catch (error) {
        clientLog.error('charge_invoice.summary_correction_failed', {}, error)
        setAlert(failureReason(error))
      }
    },
  })
  const submitting = useSelector(form.store, (s) => s.isSubmitting)
  const values = useSelector(form.store, (s) => s.values)

  // After a removal the focus moves to the next row's *Poista*, or to the
  // save button when none is left.
  useEffect(() => {
    if (focus !== undefined) {
      document.getElementById(focus)?.focus()
    }
  }, [focus])

  const remove = (kind: 'point' | 'date', at: number) => {
    const rows = [
      ...values.points.map((row) => removeId('point', row.index)),
      ...values.dates.map((row) => removeId('date', row.index)),
    ]
    const position = kind === 'point' ? at : values.points.length + at
    setFocus(rows[position + 1] ?? SAVE_ID)
    if (kind === 'point') {
      void form.removeFieldValue('points', at)
    } else {
      void form.removeFieldValue('dates', at)
    }
  }

  return (
    <Page
      width="form"
      component="form"
      noValidate
      aria-labelledby="summary-fix-title"
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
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
        <IconButton
          aria-label={m.charge_invoice_fix_close()}
          onClick={props.onClose}
        >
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
            <path d={CLOSE} />
          </svg>
        </IconButton>
        <Stack sx={{ alignItems: 'center', minWidth: 0 }}>
          <Typography
            id="summary-fix-title"
            variant="h3"
            component="h1"
            sx={{ fontSize: 18 }}
          >
            {m.paper_summary_fix_title()}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {[props.documentName, props.streetAddress].join(' · ')}
          </Typography>
        </Stack>
      </Box>
      <Stack
        component="main"
        sx={{ flex: 1, gap: 1.75, px: 2.5, pt: 1, pb: 2.5 }}
      >
        <Typography variant="body2" color="text.secondary">
          {m.paper_summary_fix_intro()}
        </Typography>
        {values.points.map((row, at) => {
          const page = points[row.index].page
          return (
            <Box
              key={`point-${String(row.index)}`}
              component="section"
              aria-label={m.paper_summary_fix_point_row({ number: at + 1 })}
              sx={{
                ...card,
                display: 'flex',
                flexDirection: 'column',
                gap: 1.5,
              }}
            >
              <form.Field
                name={`points[${String(at)}].text` as 'points[0].text'}
              >
                {(field) => (
                  <TextField
                    field={field}
                    label={m.paper_summary_fix_point_text()}
                    multiline
                  />
                )}
              </form.Field>
              <form.Field
                name={`points[${String(at)}].status` as 'points[0].status'}
              >
                {(field) => (
                  <ChoiceField
                    field={field}
                    label={m.paper_summary_fix_point_status()}
                    choices={POINT_STATUSES.map((value) => ({
                      value,
                      label: pointLabel(value),
                    }))}
                    wrap
                  />
                )}
              </form.Field>
              <RowFooter
                page={page}
                removeId={removeId('point', row.index)}
                removeLabel={m.paper_summary_fix_remove_point({
                  number: at + 1,
                })}
                disabled={submitting}
                onRemove={() => {
                  remove('point', at)
                }}
              />
            </Box>
          )
        })}
        {values.dates.map((row, at) => {
          const page = dates[row.index].page
          return (
            <Box
              key={`date-${String(row.index)}`}
              component="section"
              aria-label={m.paper_summary_fix_date_row({ number: at + 1 })}
              sx={{
                ...card,
                display: 'flex',
                flexDirection: 'column',
                gap: 1.5,
              }}
            >
              <form.Field name={`dates[${String(at)}].date` as 'dates[0].date'}>
                {(field) => (
                  <TextField
                    field={field}
                    label={m.paper_summary_fix_date_day()}
                  />
                )}
              </form.Field>
              <form.Field name={`dates[${String(at)}].time` as 'dates[0].time'}>
                {(field) => (
                  <TextField
                    field={field}
                    label={m.paper_summary_fix_date_time()}
                  />
                )}
              </form.Field>
              <form.Field name={`dates[${String(at)}].what` as 'dates[0].what'}>
                {(field) => (
                  <TextField
                    field={field}
                    label={m.paper_summary_fix_date_what()}
                    multiline
                  />
                )}
              </form.Field>
              <RowFooter
                page={page}
                removeId={removeId('date', row.index)}
                removeLabel={m.paper_summary_fix_remove_date({
                  number: at + 1,
                })}
                disabled={submitting}
                onRemove={() => {
                  remove('date', at)
                }}
              />
            </Box>
          )
        })}
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
      </Stack>
      <Stack
        component="footer"
        direction="row"
        sx={{
          position: 'sticky',
          bottom: 0,
          // Above the text fields' labels, which MUI lifts to 1.
          zIndex: 2,
          gap: 1.25,
          px: 2.5,
          pt: 1.5,
          pb: 3.5,
          bgcolor: 'background.default',
          borderTop: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Button
          variant="outlined"
          onClick={props.onClose}
          disabled={submitting}
          sx={{ minHeight: 56, borderRadius: 999, fontSize: 17 }}
        >
          {m.charge_invoice_fix_cancel()}
        </Button>
        <Button
          id={SAVE_ID}
          type="submit"
          variant="contained"
          disabled={submitting}
          sx={{ flex: 1, minHeight: 56, borderRadius: 999, fontSize: 17 }}
        >
          {submitting
            ? m.charge_invoice_fix_saving()
            : m.paper_summary_fix_save()}
        </Button>
      </Stack>
    </Page>
  )
}

/** The page the item was read from, and the button that removes it. */
function RowFooter(props: {
  page: number | null
  removeId: string
  removeLabel: string
  disabled: boolean
  onRemove: () => void
}) {
  return (
    <Stack
      direction="row"
      sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
    >
      <Typography variant="body2" color="text.secondary">
        {props.page === null
          ? ''
          : m.paper_summary_fix_page({ page: props.page })}
      </Typography>
      <Button
        id={props.removeId}
        variant="text"
        color="error"
        aria-label={props.removeLabel}
        disabled={props.disabled}
        onClick={props.onRemove}
        sx={{ minHeight: 44, borderRadius: 999 }}
      >
        {m.paper_summary_fix_remove()}
      </Button>
    </Stack>
  )
}
