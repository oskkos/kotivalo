// The sentences an answer is based on, each with its section's heading and a
// link that opens the section on vero.fi (openspec: tax-help, "What an answer
// shows"). The guidance is Finnish, so the quotes are marked as Finnish for
// assistive technology; in Swedish and English the page also says so.
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { getLocale } from '#/paraglide/runtime.js'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'

export interface QuoteView {
  id: string
  text: string
  heading: string
  url: string
}

/**
 * The quotes grouped by their section, in the order they come: one link a
 * section. By the section's id, not its address: a page whose headings have no
 * anchors gives all its sections the same one.
 */
function bySection(quotes: readonly QuoteView[]) {
  const sections: {
    id: string
    url: string
    heading: string
    quotes: QuoteView[]
  }[] = []
  for (const quote of quotes) {
    const id = quote.id.split('.')[0] ?? quote.id
    const found = sections.find((section) => section.id === id)
    if (found) {
      found.quotes.push(quote)
    } else {
      sections.push({
        id,
        url: quote.url,
        heading: quote.heading,
        quotes: [quote],
      })
    }
  }
  return sections
}

export function Quotes(props: { quotes: readonly QuoteView[] }) {
  return (
    <Stack sx={{ gap: 1.25 }}>
      <Typography variant="h3" component="h3" sx={{ fontSize: 14 }}>
        {m.tax_help_quotes_heading()}
      </Typography>
      {getLocale() === 'fi' ? null : (
        <Typography
          sx={{ fontSize: 12, fontWeight: 700, color: 'text.secondary' }}
        >
          {m.tax_help_quotes_finnish()}
        </Typography>
      )}
      <Stack component="ul" sx={{ m: 0, p: 0, gap: 1.25, listStyle: 'none' }}>
        {bySection(props.quotes).map((section) => (
          <Stack key={section.id} component="li" sx={{ gap: 0.5 }}>
            {section.quotes.map((quote) => (
              <Box
                key={quote.id}
                component="blockquote"
                lang="fi"
                sx={{
                  m: 0,
                  pl: 1.5,
                  borderLeft: `3px solid ${roles.line.divider}`,
                  fontSize: 13,
                  fontWeight: 700,
                  lineHeight: 1.45,
                }}
              >
                {quote.text}
              </Box>
            ))}
            <Link
              href={section.url}
              target="_blank"
              rel="noopener noreferrer"
              lang="fi"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                minHeight: 44,
                fontSize: 13,
                fontWeight: 900,
              }}
            >
              {m.tax_help_quote_link({ heading: section.heading })}
            </Link>
          </Stack>
        ))}
      </Stack>
    </Stack>
  )
}
