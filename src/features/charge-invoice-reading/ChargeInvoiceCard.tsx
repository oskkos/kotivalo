// The card on a charge invoice's details page (Design canvas: the documents
// pages; openspec: charge-invoice-reading, "The charge invoice card"): the
// button that reads the file, what the reading suggests for the flat's
// charges, and the accept. Its state comes from the server on every load; the
// parts that need a reading are `ReadCard`.
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { PlusLine } from '#/components/PlusMark'
import { ReasonAlert } from '#/components/ReasonAlert'
import type { DocumentGroup } from '#/features/documents/kinds'
import { setReceiptReading } from '#/features/receipt-reading/functions'
import { ReadingSwitch } from '#/features/receipt-reading/ReceiptCard'
import { treatmentLabel } from '#/features/recurring-amounts/labels'
import { clientLog } from '#/lib/client-log'
import { formatDate, formatTime } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { AlertReason } from '#/lib/reasons'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { ComparisonTable } from './ComparisonTable'
import {
  describeChange,
  describeMention,
  describeProblem,
  pointLabel,
} from './describe'
import { pageNote } from './pages'
import { acceptChargeInvoice } from './functions'
import { withNewCharges } from './labels'
import {
  useChargeInvoiceReading,
  type ChargeReadingStatus,
} from './useChargeInvoiceReading'
import type { Mention } from './suggest'
import { orderDates } from './summary'
import type { StoredReading } from './stored-reading'
import type { TreatmentSuggestion } from './treatment'
import type { ChargeInvoiceView } from './view.server'

/** The view of a card that is shown, without the failures and `none`. */
type Shown = Exclude<Extract<ChargeInvoiceView, { ok: true }>, { card: 'none' }>

interface Props {
  propertyId: string
  documentId: string
  view: Shown
  /** The group chosen in the documents' list, kept through the treatment form. */
  group?: DocumentGroup
  /** Load the page's data again. */
  onChanged: () => Promise<void>
  /** Opens the correction page; the button is left out without it. */
  onFix?: () => void
  /** Opens the page that corrects the summary; the link is left out without it. */
  onFixSummary?: () => void
}

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
  px: 2,
  py: 1.75,
} as const

function List(props: { items: readonly string[]; label: string }) {
  if (props.items.length === 0) {
    return null
  }
  return (
    <Stack sx={{ gap: 0.5 }}>
      <Typography
        variant="body2"
        component="h3"
        sx={{ fontWeight: 800, color: 'text.secondary' }}
      >
        {props.label}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {props.items.map((text, index) => (
          <Typography
            key={`${String(index)}-${text}`}
            component="li"
            variant="body2"
            sx={{ fontWeight: 700 }}
          >
            {text}
          </Typography>
        ))}
      </Box>
    </Stack>
  )
}

function SummaryList(props: { title: string; children: ReactNode }) {
  return (
    <Stack component="section" aria-label={props.title} sx={{ gap: 0.5 }}>
      <Typography
        variant="body2"
        component="h3"
        sx={{ fontWeight: 800, color: 'text.secondary' }}
      >
        {props.title}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {props.children}
      </Box>
    </Stack>
  )
}

/**
 * The paper's summary and dates above the charges (openspec:
 * add-paper-summary, "The summary on the card"). The text is shown as read, as
 * React text and never as HTML; a part with nothing in it is left out.
 */
function SummaryPart(props: {
  reading: StoredReading
  onFix: (() => void) | undefined
}) {
  const points = props.reading.summary ?? []
  const dates = orderDates(props.reading.dates ?? [])
  if (points.length === 0 && dates.length === 0) {
    return null
  }
  return (
    <Stack sx={{ gap: 1.5 }}>
      {points.length === 0 ? null : (
        <SummaryList title={m.paper_summary_title()}>
          {points.map((point, index) => (
            <Typography
              key={`${String(index)}-${point.text}`}
              component="li"
              variant="body2"
              sx={{ fontWeight: 700 }}
            >
              {point.text}{' '}
              <Typography
                component="span"
                variant="caption"
                sx={{ color: 'text.secondary', fontWeight: 800 }}
              >
                {pointLabel(point.status)}
                {point.page === null
                  ? ''
                  : `\u00a0·\u00a0${m.paper_point_page({ page: point.page })}`}
              </Typography>
            </Typography>
          ))}
        </SummaryList>
      )}
      {dates.length === 0 ? null : (
        <SummaryList title={m.paper_dates_title()}>
          {dates.map((date, index) => (
            <Typography
              key={`${String(index)}-${date.date}-${date.what}`}
              component="li"
              variant="body2"
              sx={{ fontWeight: 700 }}
            >
              {m.paper_dates_row({
                when:
                  date.time === null
                    ? formatDate(date.date)
                    : `${formatDate(date.date)} ${m.paper_dates_time({ time: formatTime(date.time) })}`,
                what: date.what,
              })}
              {date.page === null ? null : (
                <Typography
                  component="span"
                  variant="caption"
                  sx={{ color: 'text.secondary', fontWeight: 800 }}
                >
                  {`\u00a0·\u00a0${m.paper_point_page({ page: date.page })}`}
                </Typography>
              )}
            </Typography>
          ))}
        </SummaryList>
      )}
      <Typography variant="body2" color="text.secondary">
        {m.paper_summary_ai()}
        {props.reading.summaryCorrected === true
          ? ` ${m.paper_summary_corrected()}`
          : ''}
      </Typography>
      {props.onFix === undefined ? null : (
        <Box>
          <Button
            variant="outlined"
            onClick={props.onFix}
            sx={{ minHeight: 48, borderRadius: 999 }}
          >
            {m.paper_summary_fix()}
          </Button>
        </Box>
      )}
    </Stack>
  )
}

/** What a reading that failed or is not allowed says. */
function statusText(status: ChargeReadingStatus): string | undefined {
  switch (status.name) {
    case 'failed':
      return m.charge_invoice_failed()
    case 'too_large':
      return m.charge_invoice_too_large()
    case 'limit':
      return status.returns.day === 'today'
        ? m.charge_invoice_limit_today({ time: status.returns.time })
        : m.charge_invoice_limit_tomorrow({ time: status.returns.time })
    // `demo` is told by an alert of its own.
    case 'idle':
    case 'reading':
    case 'demo':
      return undefined
  }
}

/** The card of a document without a reading. */
function UnreadCard(props: {
  readingOn: boolean
  status: ChargeReadingStatus
  onRead: () => void
  onTurnOn: (on: boolean) => void
  turning: boolean
}) {
  if (props.status.name === 'reading') {
    return (
      <Stack
        role="status"
        direction="row"
        sx={{ alignItems: 'center', gap: 1 }}
      >
        <CircularProgress size={18} thickness={6} aria-hidden="true" />
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {m.charge_invoice_reading()}
        </Typography>
      </Stack>
    )
  }
  const text = statusText(props.status)
  // Trying again would be refused the same way.
  const refused =
    props.status.name === 'limit' ||
    props.status.name === 'too_large' ||
    props.status.name === 'demo'
  return (
    <Stack sx={{ gap: 1.25 }}>
      {props.readingOn ? (
        refused ? null : (
          <Button
            variant="outlined"
            onClick={props.onRead}
            sx={{ minHeight: 48, borderRadius: 999, alignSelf: 'flex-start' }}
          >
            {m.charge_invoice_read()}
          </Button>
        )
      ) : (
        <>
          <Typography variant="body2">{m.charge_invoice_off()}</Typography>
          <ReadingSwitch
            label={m.charge_invoice_switch()}
            on={false}
            disabled={props.turning}
            onChange={props.onTurnOn}
          />
        </>
      )}
      <Box role="status">
        {text === undefined ? null : (
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {text}
          </Typography>
        )}
      </Box>
      {props.status.name === 'demo' ? (
        <ReasonAlert reason="demo_no_ai" />
      ) : null}
    </Stack>
  )
}

type ReadView = Extract<Shown, { card: 'read' }>

/** The mentions of a line or a period that wasn't compared with the charges. */
const UNCOMPARED = new Set<Mention['type']>([
  'occupants_differ',
  'amount_unknown',
  'before_ownership',
  'extra_maintenance_left',
  'extra_maintenance_alone',
])

/**
 * What the card says of the charges before the changes. `shown` tells whether
 * the card has a charges part at all: a charge invoice or notice always has;
 * for a proposal, something else or an invoice with no lines, only a paper of
 * the category *Vastikeilmoitus tai -lasku* says that it gives no charges,
 * and any other paper says nothing about them.
 */
function chargesPart(view: ReadView): {
  shown: boolean
  sentence: string | undefined
} {
  const { suggestion, reading } = view
  if (suggestion.kind === 'charge_notice') {
    return { shown: true, sentence: m.charge_invoice_notice() }
  }
  // An invoice whose charges weren't found has nothing to compare either.
  const empty = reading.periods.every((period) => period.lines.length === 0)
  if (suggestion.kind !== 'charge_invoice' || empty) {
    return view.category === 'charges'
      ? { shown: true, sentence: m.charge_invoice_no_charges() }
      : { shown: false, sentence: undefined }
  }
  if (suggestion.changes.length > 0) {
    return { shown: true, sentence: undefined }
  }
  const older = suggestion.mentions.some(
    (mention) => mention.type === 'older_than_charges',
  )
  if (older) {
    return { shown: true, sentence: m.charge_invoice_older() }
  }
  // Up to date only when every line could be compared; else the notes say why.
  const uncompared =
    suggestion.blocking.length > 0 ||
    suggestion.mentions.some((mention) => UNCOMPARED.has(mention.type))
  return {
    shown: true,
    sentence: uncompared ? undefined : m.charge_invoice_up_to_date(),
  }
}

/** What the card says of the pages read, if anything. */
function pageText(view: ReadView): string | undefined {
  const note = pageNote(view.pages, view.pagesAsked)
  switch (note?.kind) {
    case 'limit':
      return m.charge_invoice_pages_limit({ pages: String(note.pages) })
    case 'cut':
      return m.charge_invoice_pages_cut({ pages: note.pages })
    case 'earlier':
      return m.charge_invoice_four_pages()
    case undefined:
      return undefined
  }
}

const TreatmentButton = createLink(Button)

/**
 * What the document says of the financing charges' treatment, with the flat's
 * own, and the button to set it when it is decided and differs (openspec:
 * charge-invoice-reading, "The financing charge treatment from a document").
 */
function TreatmentPart(props: {
  propertyId: string
  documentId: string
  group: DocumentGroup | undefined
  treatment: TreatmentSuggestion
}) {
  const { treatment } = props
  const { compared, comparedOn, historyFrom, latest, status } = treatment
  const line = {
    same: m.charge_invoice_treatment_same(),
    between:
      comparedOn === null || historyFrom === null || latest === undefined
        ? undefined
        : m.charge_invoice_treatment_between({
            date: formatDate(comparedOn),
            first: formatDate(historyFrom),
            latest: formatDate(latest.validFrom),
          }),
    proposed: m.charge_invoice_treatment_proposed(),
    undecided: m.charge_invoice_treatment_undecided(),
    set: undefined,
    change: undefined,
  }[status]
  return (
    <Stack
      component="section"
      aria-labelledby="charge-invoice-treatment-title"
      sx={{ gap: 0.75 }}
    >
      <Typography
        id="charge-invoice-treatment-title"
        variant="body2"
        component="h3"
        sx={{ fontWeight: 800, color: 'text.secondary' }}
      >
        {m.charge_invoice_treatment_title()}
      </Typography>
      <Typography variant="body2">
        {m.charge_invoice_treatment_quote({ sentence: treatment.sentence })}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        {m.charge_invoice_treatment_document({
          treatment: treatmentLabel[treatment.treatment](),
        })}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        {compared
          ? m.charge_invoice_treatment_flat({
              treatment: treatmentLabel[compared.value](),
              date: formatDate(compared.validFrom),
            })
          : comparedOn === null || latest === undefined
            ? m.charge_invoice_treatment_flat_none()
            : m.charge_invoice_treatment_flat_none_on({
                date: formatDate(comparedOn),
              })}
      </Typography>
      {latest && compared !== latest ? (
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {m.charge_invoice_treatment_flat_latest({
            treatment: treatmentLabel[latest.value](),
            date: formatDate(latest.validFrom),
          })}
        </Typography>
      ) : null}
      {line === undefined ? null : (
        <Typography variant="body2" color="text.secondary">
          {line}
        </Typography>
      )}
      {status === 'set' || status === 'change' ? (
        <TreatmentButton
          variant="outlined"
          to="/properties/$propertyId/amounts/treatment"
          params={{ propertyId: props.propertyId }}
          search={{
            treatment: treatment.treatment,
            from: treatment.month ?? undefined,
            document: props.documentId,
            group: props.group,
          }}
          sx={{ minHeight: 48, borderRadius: 999, alignSelf: 'flex-start' }}
        >
          {status === 'set'
            ? m.charge_invoice_treatment_set()
            : m.charge_invoice_treatment_change()}
        </TreatmentButton>
      ) : null}
    </Stack>
  )
}

function ReadCard(
  props: Props & {
    view: ReadView
    reading: ReturnType<typeof useChargeInvoiceReading>
  },
) {
  const { view } = props
  const { suggestion, reading } = view
  const labels = withNewCharges(view.labels, suggestion.changes)
  const [accepting, setAccepting] = useState(false)
  const [saved, setSaved] = useState<'saved' | 'missed'>()
  const [alert, setAlert] = useState<AlertReason>()
  const charges = chargesPart(view)
  const { sentence } = charges
  const pages = pageText(view)
  const againText = statusText(props.reading.status)
  const readingAgain = props.reading.status.name === 'reading'
  const accept = async () => {
    setAccepting(true)
    setAlert(undefined)
    setSaved(undefined)
    try {
      const result = await acceptChargeInvoice({
        data: {
          propertyId: props.propertyId,
          documentId: props.documentId,
          key: suggestion.key,
        },
      })
      if (result.ok) {
        setSaved(result.missed > 0 ? 'missed' : 'saved')
      } else {
        setAlert(result.reason)
      }
      // Also after a refusal: the card shows what is left.
      await props.onChanged()
    } catch (error) {
      clientLog.error('charge_invoice.accept_failed', {}, error)
      setAlert(failureReason(error))
    } finally {
      setAccepting(false)
    }
  }
  return (
    <Stack sx={{ gap: 1.5 }}>
      {saved === undefined ? null : (
        <Alert
          severity={saved === 'saved' ? 'success' : 'warning'}
          role="status"
        >
          {saved === 'saved'
            ? m.charge_invoice_saved()
            : m.charge_invoice_changed_meanwhile()}
        </Alert>
      )}
      {alert === undefined ? null : <ReasonAlert reason={alert} />}
      <SummaryPart reading={reading} onFix={props.onFixSummary} />
      {sentence === undefined ? null : (
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {sentence}
        </Typography>
      )}
      {charges.shown ? (
        <>
          {view.comparisons.map((comparison) => (
            <ComparisonTable
              key={comparison.period}
              comparison={comparison}
              reading={reading}
              labels={view.labels}
            />
          ))}
          <List
            label={m.charge_invoice_changes()}
            items={suggestion.changes.map((change) =>
              describeChange(change, labels),
            )}
          />
          <List
            label={m.charge_invoice_notes()}
            items={[
              ...suggestion.mentions.map((mention) =>
                describeMention(mention, reading, labels),
              ),
              ...suggestion.blocking.map((problem) =>
                describeProblem(problem, reading),
              ),
              ...suggestion.warnings.map((problem) =>
                describeProblem(problem, reading),
              ),
            ]}
          />
        </>
      ) : null}
      {!charges.shown && view.treatment === undefined ? (
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {m.charge_invoice_nothing()}
        </Typography>
      ) : null}
      {pages === undefined ? null : (
        <Typography variant="body2" color="text.secondary">
          {pages}
        </Typography>
      )}
      {suggestion.changes.length > 0 ? (
        <Typography variant="body2" color="text.secondary">
          {m.charge_invoice_footnote()}
        </Typography>
      ) : null}
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
        {suggestion.changes.length > 0 && suggestion.blocking.length === 0 ? (
          <Button
            variant="contained"
            disabled={accepting}
            onClick={() => {
              void accept()
            }}
            sx={{ minHeight: 48, borderRadius: 999 }}
          >
            {accepting
              ? m.charge_invoice_accepting()
              : m.charge_invoice_accept()}
          </Button>
        ) : null}
        {view.canReadAgain && !readingAgain ? (
          <Button
            variant="outlined"
            onClick={() => {
              void props.reading.again()
            }}
            sx={{ minHeight: 48, borderRadius: 999 }}
          >
            {m.charge_invoice_read_again()}
          </Button>
        ) : null}
        {props.onFix && suggestion.kind === 'charge_invoice' ? (
          <Button
            variant="outlined"
            onClick={props.onFix}
            sx={{ minHeight: 48, borderRadius: 999 }}
          >
            {m.charge_invoice_fix()}
          </Button>
        ) : null}
      </Stack>
      {readingAgain ? (
        <Stack
          role="status"
          direction="row"
          sx={{ alignItems: 'center', gap: 1 }}
        >
          <CircularProgress size={18} thickness={6} aria-hidden="true" />
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {m.charge_invoice_reading()}
          </Typography>
        </Stack>
      ) : (
        <Box role="status">
          {props.reading.status.name === 'demo' ? (
            <ReasonAlert reason="demo_no_ai" />
          ) : null}
          {againText === undefined ? null : (
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {againText}
            </Typography>
          )}
        </Box>
      )}
      {view.treatment === undefined ? null : (
        <TreatmentPart
          propertyId={props.propertyId}
          documentId={props.documentId}
          group={props.group}
          treatment={view.treatment}
        />
      )}
    </Stack>
  )
}

function Shell(props: { title: string; children: ReactNode }) {
  return (
    <Box component="section" aria-labelledby="charge-invoice-title" sx={card}>
      <Stack sx={{ gap: 1.25 }}>
        <Typography
          id="charge-invoice-title"
          variant="h3"
          component="h2"
          sx={{ fontSize: 17 }}
        >
          {props.title}
        </Typography>
        {props.children}
      </Stack>
    </Box>
  )
}

export function ChargeInvoiceCard(props: Props) {
  const { view } = props
  const reading = useChargeInvoiceReading({
    propertyId: props.propertyId,
    documentId: props.documentId,
    tooLarge: view.card === 'unread' && view.tooLarge,
    onRead: props.onChanged,
  })
  const [turning, setTurning] = useState(false)

  const turn = async (on: boolean) => {
    setTurning(true)
    try {
      await setReceiptReading({ data: { on } })
      await props.onChanged()
    } catch (error) {
      clientLog.error('charge_invoice.setting_failed', {}, error)
    } finally {
      setTurning(false)
    }
  }

  if (view.card === 'plus') {
    return (
      <Shell title={m.charge_invoice_title_unread()}>
        <PlusLine>{m.charge_invoice_plus()}</PlusLine>
      </Shell>
    )
  }
  if (view.card === 'unread') {
    return (
      <Shell title={m.charge_invoice_title_unread()}>
        <UnreadCard
          readingOn={view.readingOn}
          status={reading.status}
          turning={turning}
          onRead={() => {
            void reading.start()
          }}
          onTurnOn={(on) => {
            void turn(on)
          }}
        />
      </Shell>
    )
  }
  return (
    <Shell title={m.charge_invoice_title()}>
      <ReadCard {...props} view={view} reading={reading} />
    </Shell>
  )
}
