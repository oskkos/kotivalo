// /account/whats-new: what is new in the app, under its month (openspec:
// whats-new, "The page of what is new").
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from '@tanstack/react-router'
import { useEffect, useId } from 'react'
import { Page } from '#/components/Page'
import { PlusMark } from '#/components/PlusMark'
import { useDemo } from '#/components/use-demo'
import { formatMonth } from '#/lib/format'
import { guidePageUrl } from '#/lib/guide'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { ENTRIES, type ListedEntry } from './entries'
import { byMonth, isNewer } from './news'
import { textsOf } from './texts'

interface Props {
  /** The newest entry the user has seen; null if none. */
  seen: string | null
  /** Stores `id` as the newest entry seen. */
  onSeen: (id: string) => void
  entries?: readonly ListedEntry[]
}

// The mark stays on the line of the last word, not alone on the next one.
function WithPlusMark({ text }: { text: string }) {
  const last = text.lastIndexOf(' ') + 1
  return (
    <>
      {text.slice(0, last)}
      <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
        {text.slice(last)}
        <Box component="span" sx={{ ml: 0.75, verticalAlign: 'text-bottom' }}>
          <PlusMark size={20} label={m.plus_mark_label()} />
        </Box>
      </Box>
    </>
  )
}

function BigEntry({ entry }: { entry: Extract<ListedEntry, { size: 'big' }> }) {
  const titleId = useId()
  const texts = textsOf(entry.id)
  return (
    <Stack
      component="article"
      aria-labelledby={titleId}
      sx={{
        gap: 0.75,
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        p: 2,
      }}
    >
      <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
        <Typography id={titleId} variant="h3" component="h3" sx={{ flex: 1 }}>
          {texts.title?.()}
        </Typography>
        {entry.plus ? <PlusMark label={m.plus_mark_label()} /> : null}
      </Stack>
      <Typography>{texts.text()}</Typography>
      <Link
        href={guidePageUrl(getLocale(), entry.guide)}
        target="_blank"
        rel="noopener"
        aria-describedby={titleId}
        sx={{
          alignSelf: 'flex-start',
          display: 'inline-flex',
          alignItems: 'center',
          minHeight: 44,
          fontWeight: 800,
        }}
      >
        {m.whats_new_guide_link()}
      </Link>
    </Stack>
  )
}

export function WhatsNewPage({ seen, onSeen, entries = ENTRIES }: Props) {
  const demo = useDemo()
  const newest = entries.at(0)?.id

  // In an effect, not in the loader: a preload must not mark anything, and a
  // GET must not change the user.
  useEffect(() => {
    // The demo saves nothing.
    if (!demo && newest !== undefined && isNewer(entries, newest, seen)) {
      onSeen(newest)
    }
  }, [demo, entries, newest, seen, onSeen])

  return (
    <Page width="form">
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
          component={RouterLink}
          to="/account"
          aria-label={m.whats_new_back()}
        >
          <svg
            width="24"
            height="24"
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
        </IconButton>
        <Typography
          variant="h3"
          component="h1"
          sx={{ fontSize: 18, textAlign: 'center' }}
        >
          {m.whats_new_title()}
        </Typography>
      </Box>
      <Stack component="main" sx={{ gap: 3, px: 2.5, pt: 1.25, pb: 2.5 }}>
        {byMonth(entries).map(({ month, big, improvements }) => (
          <Stack
            component="section"
            key={month}
            aria-labelledby={`month-${month}`}
            sx={{ gap: 1.5 }}
          >
            <Typography id={`month-${month}`} variant="h2">
              {formatMonth(
                Number(month.slice(0, 4)),
                Number(month.slice(5, 7)),
              )}
            </Typography>
            {big.map((entry) => (
              <BigEntry key={entry.id} entry={entry} />
            ))}
            {improvements.length === 0 ? null : (
              <Stack sx={{ gap: 0.75 }}>
                <Typography variant="h3" component="h3">
                  {m.whats_new_improvements()}
                </Typography>
                <Box
                  component="ul"
                  sx={{ display: 'grid', gap: 0.75, m: 0, pl: 2.5 }}
                >
                  {improvements.map((entry) => (
                    <Typography component="li" key={entry.id}>
                      {entry.plus ? (
                        <WithPlusMark text={textsOf(entry.id).text()} />
                      ) : (
                        textsOf(entry.id).text()
                      )}
                    </Typography>
                  ))}
                </Box>
              </Stack>
            )}
          </Stack>
        ))}
      </Stack>
    </Page>
  )
}
