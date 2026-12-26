// What a question got (openspec: tax-help, "What an answer shows" and "When
// there is no answer"): the answer as plain text with its quotes, or why there
// is none. The answer is text nodes only: nothing in it is rendered as markup.
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { Ref } from 'react'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { Quotes } from './Quotes'
import type { AskResult } from './result'

type Result = Extract<AskResult, { ok: true }>

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
  p: 2,
  gap: 1.5,
} as const

/** The heading takes focus when an answer comes, so it is read at once. */
export function AnswerView({
  question,
  result,
  guidanceUrl,
  headingRef,
}: {
  question: string
  result: Result
  /** The guidance the answers without a quote link to. */
  guidanceUrl: string
  headingRef: Ref<HTMLHeadingElement>
}) {
  const title = {
    answered: m.tax_help_answer_heading(),
    not_found: m.tax_help_not_found_title(),
    outside: m.tax_help_outside_title(),
    not_tax: m.tax_help_not_tax_title(),
  }[result.outcome]
  return (
    <Stack
      component="section"
      aria-label={m.tax_help_answer_heading()}
      sx={card}
    >
      <Stack sx={{ gap: 0.25 }}>
        <Typography
          component="span"
          sx={{ fontSize: 12, fontWeight: 800, color: 'text.secondary' }}
        >
          {m.tax_help_question_heading()}
        </Typography>
        <Typography
          sx={{ fontSize: 14, fontWeight: 800, overflowWrap: 'anywhere' }}
        >
          {question}
        </Typography>
      </Stack>
      <Typography
        ref={headingRef}
        variant="h3"
        component="h2"
        tabIndex={-1}
        sx={{ outline: 'none' }}
      >
        {title}
      </Typography>
      {result.outcome === 'answered' ? (
        <>
          <Typography sx={{ fontSize: 15, fontWeight: 700, lineHeight: 1.5 }}>
            {result.answer}
          </Typography>
          <Quotes quotes={result.quotes} />
          <Typography
            sx={{ fontSize: 12, fontWeight: 700, color: 'text.secondary' }}
          >
            {m.tax_help_ai_note()}
          </Typography>
        </>
      ) : (
        <>
          <Typography sx={{ fontSize: 14, fontWeight: 700, lineHeight: 1.45 }}>
            {
              {
                not_found: m.tax_help_not_found_text(),
                outside: m.tax_help_outside_text(),
                not_tax: m.tax_help_not_tax_text(),
              }[result.outcome]
            }
          </Typography>
          <Link
            href={guidanceUrl}
            target="_blank"
            rel="noopener noreferrer"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              minHeight: 44,
              fontSize: 14,
              fontWeight: 900,
            }}
          >
            {m.tax_help_guidance_link()}
          </Link>
        </>
      )}
    </Stack>
  )
}
