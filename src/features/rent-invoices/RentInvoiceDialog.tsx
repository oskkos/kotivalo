// Downloading a rent invoice or a payment schedule (openspec: rent-invoices,
// "Downloading a month's rent invoice", "Downloading a payment schedule",
// "The language of a rent invoice"): asks the server for the tenancy's months
// once when it opens, draws the PDF in the browser with the library loaded
// only now, and downloads it. Nothing is stored, so nothing is logged on
// success; a failure is logged without names or amounts.
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MuiTextField from '@mui/material/TextField'
import Stack from '@mui/material/Stack'
import { createClientOnlyFn } from '@tanstack/react-start'
import { useEffect, useState } from 'react'
import { ReasonAlert } from '#/components/ReasonAlert'
import { saveBlob } from '#/components/pdf/save'
import { clientLog } from '#/lib/client-log'
import { formatMonth } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import { reasonText, type AlertReason, type FieldReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { getLocale, locales, type Locale } from '#/paraglide/runtime.js'
import { getRentInvoiceData } from './functions'
import { invoiceDocument } from './invoice-document'
import { defaultMonth, defaultPeriod, periodProblem } from './months'
import type { RentPdf } from './document'
import type { RentInvoiceData } from './invoice-data'
import { scheduleDocument } from './schedule-document'

type Kind = 'invoice' | 'schedule'

interface Props {
  propertyId: string
  tenancyId: string
  open: boolean
  onClose: () => void
  /** Loads the tenancy's data; the server function by default. */
  load?: (input: {
    propertyId: string
    tenancyId: string
  }) => Promise<
    RentInvoiceData | { ok: false; reason: AlertReason | FieldReason }
  >
  /** Builds the PDF; jsPDF's renderer, loaded on demand, by default. */
  build?: (document: RentPdf) => Promise<Blob>
  /** Hands the file to the browser. */
  save?: (blob: Blob, fileName: string) => void
}

const loadData = (input: { propertyId: string; tenancyId: string }) =>
  getRentInvoiceData({ data: input })

// Client only, so the Worker's bundle leaves out jsPDF: the server never draws
// the PDF.
const loadRenderer = createClientOnlyFn(() => import('./rent-render'))

async function buildPdf(document: RentPdf): Promise<Blob> {
  const { renderRentPdf } = await loadRenderer()
  return renderRentPdf(document)
}

const LANGUAGES: Record<Locale, () => string> = {
  fi: () => m.language_fi(),
  sv: () => m.language_sv(),
  en: () => m.language_en(),
}

function MonthSelect(props: {
  label: string
  months: readonly string[]
  value: string
  onChange: (month: string) => void
  reason?: FieldReason
}) {
  return (
    <MuiTextField
      select
      label={props.label}
      value={props.value}
      onChange={(e) => {
        props.onChange(e.target.value)
      }}
      error={props.reason !== undefined}
      helperText={props.reason ? reasonText(props.reason).text : undefined}
      slotProps={{ select: { native: true } }}
    >
      {props.months.map((month) => (
        <option key={month} value={month}>
          {formatMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)))}
        </option>
      ))}
    </MuiTextField>
  )
}

export function RentInvoiceDialog(props: Props) {
  const load = props.load ?? loadData
  const build = props.build ?? buildPdf
  const save = props.save ?? saveBlob
  const [data, setData] = useState<RentInvoiceData>()
  const [loadFailed, setLoadFailed] = useState<AlertReason>()
  const [kind, setKind] = useState<Kind>('invoice')
  const [month, setMonth] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [language, setLanguage] = useState<Locale>(() => getLocale())
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<AlertReason>()
  const [refused, setRefused] = useState(false)

  useEffect(() => {
    const state = { cancelled: false }
    void (async () => {
      try {
        const result = await load({
          propertyId: props.propertyId,
          tenancyId: props.tenancyId,
        })
        if (state.cancelled) {
          return
        }
        if (!result.ok) {
          setLoadFailed(result.reason as AlertReason)
          return
        }
        setData(result)
        setMonth(defaultMonth(result.months, result.today) ?? '')
        const period = defaultPeriod(result.months, result.today)
        setFrom(period?.from ?? '')
        setTo(period?.to ?? '')
      } catch (error) {
        clientLog.error('rent_invoice.data_failed', {}, error)
        if (!state.cancelled) {
          setLoadFailed(failureReason(error))
        }
      }
    })()
    return () => {
      state.cancelled = true
    }
  }, [load, props.propertyId, props.tenancyId])

  const offered = data?.months.map((offeredMonth) => offeredMonth.month) ?? []
  const problem = kind === 'schedule' ? periodProblem(from, to) : undefined

  const download = async () => {
    if (!data) {
      return
    }
    setRefused(true)
    if (problem) {
      return
    }
    setBusy(true)
    setFailed(undefined)
    try {
      const document =
        kind === 'invoice'
          ? invoiceDocument(data, { from: month, to: month }, language)
          : scheduleDocument(data, from, to, language)
      if (!document) {
        return
      }
      const blob = await build(document)
      save(blob, document.fileName)
    } catch (error) {
      clientLog.error('rent_invoice.download_failed', {}, error)
      setFailed(failureReason(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      aria-labelledby="rent-download-title"
      fullWidth
    >
      <DialogTitle
        id="rent-download-title"
        sx={{ fontSize: 20, fontWeight: 900, lineHeight: 1.3, pb: 0.5 }}
      >
        {m.rent_download_title()}
      </DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 2, pt: 0.5 }}>
          {loadFailed ? <ReasonAlert reason={loadFailed} /> : null}
          {!data && !loadFailed ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
              <CircularProgress size={28} aria-label={m.pdf_busy()} />
            </Box>
          ) : null}
          {data && offered.length === 0 ? (
            <Alert severity="info">{m.rent_download_no_months()}</Alert>
          ) : null}
          {data && offered.length > 0 ? (
            <>
              <Stack direction="row" sx={{ gap: 0.75 }} role="group">
                {(['invoice', 'schedule'] as const).map((choice) => (
                  <Button
                    key={choice}
                    fullWidth
                    variant={kind === choice ? 'contained' : 'outlined'}
                    aria-pressed={kind === choice}
                    onClick={() => {
                      setKind(choice)
                    }}
                  >
                    {choice === 'invoice'
                      ? m.rent_download_kind_invoice()
                      : m.rent_download_kind_schedule()}
                  </Button>
                ))}
              </Stack>
              {kind === 'invoice' ? (
                <MonthSelect
                  label={m.rent_download_month()}
                  months={offered}
                  value={month}
                  onChange={setMonth}
                />
              ) : (
                <>
                  <MonthSelect
                    label={m.rent_download_from()}
                    months={offered}
                    value={from}
                    onChange={setFrom}
                  />
                  <MonthSelect
                    label={m.rent_download_to()}
                    months={offered}
                    value={to}
                    onChange={setTo}
                    reason={refused ? problem : undefined}
                  />
                </>
              )}
              <MuiTextField
                select
                label={m.rent_download_language()}
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value as Locale)
                }}
                slotProps={{ select: { native: true } }}
              >
                {locales.map((locale) => (
                  <option key={locale} value={locale}>
                    {LANGUAGES[locale]()}
                  </option>
                ))}
              </MuiTextField>
            </>
          ) : null}
          {failed ? <ReasonAlert reason={failed} /> : null}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" onClick={props.onClose}>
          {m.amounts_dialog_cancel()}
        </Button>
        {data && offered.length > 0 ? (
          <Button
            disabled={busy}
            onClick={() => {
              void download()
            }}
          >
            {busy ? m.pdf_busy() : m.rent_download_submit()}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  )
}
