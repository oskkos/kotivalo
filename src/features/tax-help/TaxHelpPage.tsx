// The tax help page (openspec: tax-help, "The tax help page" and "Asking a tax
// question"): the question form for a user with Plus, the answer, the ready
// questions and the sources. The question and the answer live in this
// component's state only: neither is stored, put in the address or logged.
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm } from '@tanstack/react-form'
import { createLink } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { Page } from '#/components/Page'
import { PlusLine } from '#/components/PlusMark'
import { ReasonAlert } from '#/components/ReasonAlert'
import { TextField } from '#/components/form/TextField'
import { clientLog } from '#/lib/client-log'
import { formatDate } from '#/lib/format'
import { failureReason } from '#/lib/network-error'
import type { FieldReason, Reason } from '#/lib/reasons'
import { readingField } from '#/features/receipt-reading/reading-glow'
import { returnTime } from '#/features/receipt-reading/return-time'
import { m } from '#/paraglide/messages.js'
import { AnswerView } from './AnswerView'
import { ReadyQuestions } from './ReadyQuestions'
import { askTaxQuestion } from './functions'
import type { AskResult } from './result'
import { taxQuestion } from './schemas'
import type { TaxHelpView } from './view.server'

const IconLink = createLink(IconButton)

function BackIcon() {
  return (
    <svg
      width={22}
      height={22}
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
  )
}

/** What the page shows below the form: nothing yet, an answer or why not. */
interface Shown {
  question: string
  result: Extract<AskResult, { ok: true }>
}

export function TaxHelpPage(props: {
  view: TaxHelpView
  /** The time now, for telling when the day's questions come back. */
  now?: () => Date
}) {
  const { view } = props
  const [pending, setPending] = useState(false)
  const [shown, setShown] = useState<Shown>()
  const [fieldReason, setFieldReason] = useState<FieldReason>()
  const [alert, setAlert] = useState<Reason>()
  const [availableAt, setAvailableAt] = useState<string>()
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (shown) {
      headingRef.current?.focus()
    }
  }, [shown])

  const form = useForm({
    defaultValues: { question: '' },
    onSubmit: async ({ value }) => {
      setFieldReason(undefined)
      setAlert(undefined)
      setAvailableAt(undefined)
      const checked = taxQuestion.safeParse(value.question)
      if (!checked.success) {
        setFieldReason(
          checked.error.issues[0]?.message === 'tax_question_too_long'
            ? 'tax_question_too_long'
            : 'tax_question_too_short',
        )
        return
      }
      setPending(true)
      try {
        const result = await askTaxQuestion({
          data: { question: checked.data },
        })
        if (result.ok) {
          setShown({ question: checked.data, result })
          return
        }
        setShown(undefined)
        if (
          result.reason === 'tax_question_too_short' ||
          result.reason === 'tax_question_too_long'
        ) {
          setFieldReason(result.reason)
          return
        }
        if (result.reason === 'tax_help_limit_reached') {
          setAvailableAt(result.availableAt)
        }
        setAlert(result.reason)
      } catch (error) {
        clientLog.error('tax_help.ask_failed', {}, error)
        setShown(undefined)
        setAlert(failureReason(error))
      } finally {
        setPending(false)
      }
    },
  })

  const when = availableAt
    ? returnTime(new Date(availableAt), (props.now ?? (() => new Date()))())
    : undefined

  return (
    <Page width="form">
      <Stack
        component="header"
        direction="row"
        sx={{ alignItems: 'center', gap: 0.5, px: 1.5, pt: 2, pb: 0.5 }}
      >
        <IconLink to="/year-summary" aria-label={m.tax_help_back()}>
          <BackIcon />
        </IconLink>
        <Typography
          variant="h3"
          component="h1"
          sx={{ fontSize: 22, letterSpacing: '-0.02em' }}
        >
          {m.tax_help_title()}
        </Typography>
      </Stack>
      <Stack sx={{ gap: 2.5, px: 2, pt: 1, pb: 4 }}>
        <Typography
          sx={{ fontSize: 14, fontWeight: 700, color: 'text.secondary' }}
        >
          {m.tax_help_intro()}
        </Typography>

        {view.plus ? (
          <Stack
            component="form"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              void form.handleSubmit()
            }}
            sx={{ gap: 1.5 }}
          >
            <form.Field name="question">
              {(field) => (
                <TextField
                  field={field}
                  label={m.tax_help_form_label()}
                  hint={m.tax_help_form_hint()}
                  reason={fieldReason}
                  multiline
                  minRows={3}
                  fullWidth
                  disabled={pending}
                  sx={pending ? readingField : undefined}
                />
              )}
            </form.Field>
            <Button
              type="submit"
              variant="contained"
              color="accent"
              disabled={pending}
              sx={{ alignSelf: 'flex-start', minHeight: 48, px: 4 }}
            >
              {m.tax_help_ask()}
            </Button>
            <Typography role="status" sx={{ fontSize: 13, fontWeight: 800 }}>
              {pending ? m.tax_help_asking() : null}
            </Typography>
          </Stack>
        ) : (
          <PlusLine variant="body1">{m.tax_help_plus_line()}</PlusLine>
        )}

        {alert === undefined ? null : (
          <Stack sx={{ gap: 1 }}>
            <ReasonAlert reason={alert} />
            {when === undefined ? null : (
              <Typography sx={{ fontSize: 14, fontWeight: 800 }}>
                {when.day === 'today'
                  ? m.tax_help_limit_when_today({ time: when.time })
                  : m.tax_help_limit_when_tomorrow({ time: when.time })}
              </Typography>
            )}
          </Stack>
        )}

        {shown === undefined ? null : (
          <AnswerView
            headingRef={headingRef}
            question={shown.question}
            result={shown.result}
            guidanceUrl={view.guidanceUrl}
          />
        )}

        <ReadyQuestions view={view} />

        <Stack component="section" sx={{ gap: 0.75 }}>
          <Typography variant="h3" component="h2">
            {m.tax_help_sources_heading()}
          </Typography>
          <Typography
            sx={{ fontSize: 13, fontWeight: 700, color: 'text.secondary' }}
          >
            {m.tax_help_sources_text({ date: formatDate(view.readOn) })}
          </Typography>
          <Stack component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {view.documents.map((document) => (
              <li key={document.id}>
                <Link
                  href={document.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  lang="fi"
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    minHeight: 44,
                    fontSize: 14,
                    fontWeight: 900,
                  }}
                >
                  {document.name}
                </Link>
              </li>
            ))}
          </Stack>
          <Typography
            sx={{ fontSize: 13, fontWeight: 700, color: 'text.secondary' }}
          >
            {m.tax_help_sources_scope()}
          </Typography>
        </Stack>
      </Stack>
    </Page>
  )
}
