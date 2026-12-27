// The ready tax questions (openspec: tax-help, "Ready tax questions"): each
// opens in place to its answer and quotes. Native buttons with aria-expanded;
// nothing is sent to the provider and nothing counts toward the day.
import ButtonBase from '@mui/material/ButtonBase'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useState } from 'react'
import { getLocale } from '#/paraglide/runtime.js'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import {
  READY_QUESTION_IDS,
  READY_QUOTES,
  type ReadyQuestionId,
  type ReadyTexts,
} from './content/ready'
import { readyEn } from './content/ready.en'
import { readyFi } from './content/ready.fi'
import { readySv } from './content/ready.sv'
import { Quotes, type QuoteView } from './Quotes'
import type { TaxHelpView } from './view.server'

const TEXTS: Record<'fi' | 'sv' | 'en', ReadyTexts> = {
  fi: readyFi,
  sv: readySv,
  en: readyEn,
}

function quotesOf(id: ReadyQuestionId, view: TaxHelpView): QuoteView[] {
  return READY_QUOTES[id].flatMap((quote) => {
    const section = view.sections[quote.id.split('.')[0] ?? '']
    return section === undefined
      ? []
      : [{ ...quote, heading: section.heading, url: section.url }]
  })
}

function ReadyQuestion(props: {
  id: ReadyQuestionId
  texts: ReadyTexts
  view: TaxHelpView
}) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const { question, answer } = props.texts[props.id]
  return (
    <Stack
      component="li"
      sx={{
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
      }}
    >
      <ButtonBase
        component="button"
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((current) => !current)
        }}
        sx={{
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 1.5,
          minHeight: 56,
          px: 2,
          py: 1,
          textAlign: 'left',
          fontFamily: 'inherit',
          fontSize: 14,
          fontWeight: 800,
          borderRadius: `${String(radii.card)}px`,
        }}
      >
        <span>{question}</span>
        <svg
          width={20}
          height={20}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={{
            flexShrink: 0,
            transform: open ? 'rotate(180deg)' : undefined,
          }}
        >
          <path d="M6 9 L12 15 L18 9" />
        </svg>
      </ButtonBase>
      <Stack
        id={panelId}
        role="region"
        aria-label={question}
        hidden={!open}
        sx={{ display: open ? 'flex' : 'none', gap: 1.5, px: 2, pb: 2 }}
      >
        <Typography sx={{ fontSize: 14, fontWeight: 700, lineHeight: 1.45 }}>
          {answer}
        </Typography>
        <Quotes quotes={quotesOf(props.id, props.view)} />
      </Stack>
    </Stack>
  )
}

export function ReadyQuestions(props: { view: TaxHelpView }) {
  const headingId = useId()
  const texts = TEXTS[getLocale()]
  return (
    <Stack component="section" aria-labelledby={headingId} sx={{ gap: 1 }}>
      <Typography id={headingId} variant="h3" component="h2">
        {m.tax_help_ready_heading()}
      </Typography>
      <Typography
        sx={{ fontSize: 13, fontWeight: 700, color: 'text.secondary' }}
      >
        {m.tax_help_ready_intro()}
      </Typography>
      <Stack component="ul" sx={{ m: 0, p: 0, gap: 1, listStyle: 'none' }}>
        {READY_QUESTION_IDS.map((id) => (
          <ReadyQuestion key={id} id={id} texts={texts} view={props.view} />
        ))}
      </Stack>
    </Stack>
  )
}
