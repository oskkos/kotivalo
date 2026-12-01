/* eslint-disable @eslint-react/no-array-index-key -- the text is static content: its parts and blocks have no ids and never reorder. */
// /privacy and /terms: a legal text in the reader's language, readable
// without signing in (openspec: privacy). The text is content
// (content/*.ts); only the page around it is messages.
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Page } from '#/components/Page'
import { formatDate } from '#/lib/format'
import { safeRedirect } from '#/lib/redirect'
import { supportAddress } from '#/lib/support'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { legalDocument } from './content'
import type { Block, LegalKind, Part } from './content/types'
import { PRIVACY_DATE, TERMS_DATE, TERMS_VERSION } from './version'

function BackIcon() {
  return (
    <svg
      width={24}
      height={24}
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

function Parts({ parts }: { parts: Part[] }) {
  const address = supportAddress(getLocale())
  return parts.map((part, index) => {
    if (typeof part === 'string') {
      return part
    }
    switch (part.kind) {
      case 'strong':
        return (
          <Box component="strong" key={index} sx={{ fontWeight: 800 }}>
            {part.text}
          </Box>
        )
      case 'em':
        return <em key={index}>{part.text}</em>
      case 'link':
        return (
          <Link key={index} href={part.href} sx={{ fontWeight: 800 }}>
            {part.text}
          </Link>
        )
      case 'support':
        return (
          <Link
            key={index}
            href={`mailto:${address}`}
            sx={{ fontWeight: 800, overflowWrap: 'anywhere' }}
          >
            {address}
          </Link>
        )
    }
  })
}

function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((block, index) =>
    block.kind === 'paragraph' ? (
      <Typography key={index}>
        <Parts parts={block.parts} />
      </Typography>
    ) : (
      <Box
        key={index}
        component="ul"
        sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.75 }}
      >
        {block.items.map((item, i) => (
          <Typography key={i} component="li">
            <Parts parts={item} />
          </Typography>
        ))}
      </Box>
    ),
  )
}

interface Props {
  kind: LegalKind
  /** Where the reader came from (`?from=`); only a path in this app counts. */
  from?: string | undefined
}

export function LegalDocumentView({ kind, from }: Props) {
  const doc = legalDocument(kind, getLocale())
  // A reader who didn't come from a page of the app goes back to sign-in.
  const back = from === undefined ? '/sign-in' : safeRedirect(from)
  return (
    <Page width="page">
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
        <IconButton component="a" href={back} aria-label={m.legal_back()}>
          <BackIcon />
        </IconButton>
        <span />
      </Box>
      <Stack component="main" sx={{ gap: 2, px: 2.5, pt: 1.25, pb: 4 }}>
        <Typography variant="h2" component="h1">
          {doc.title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {kind === 'privacy'
            ? m.legal_privacy_updated({ date: formatDate(PRIVACY_DATE) })
            : m.legal_terms_version({
                version: TERMS_VERSION,
                date: formatDate(TERMS_DATE),
              })}
        </Typography>
        <Typography>
          <Parts parts={doc.intro} />
        </Typography>
        {doc.sections.map((section) => (
          <Stack key={section.heading} component="section" sx={{ gap: 1.25 }}>
            <Typography variant="h3" component="h2" sx={{ fontSize: 18 }}>
              {section.heading}
            </Typography>
            <Blocks blocks={section.blocks} />
          </Stack>
        ))}
      </Stack>
    </Page>
  )
}
