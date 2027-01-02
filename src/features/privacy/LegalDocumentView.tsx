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
import { sellerDetails, sellerFrom, type Seller } from '#/lib/seller'
import { supportAddress } from '#/lib/support'
import { withdrawalForm } from '#/lib/withdrawal-form'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { backTarget } from './back-target'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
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

function Parts({ parts, seller }: { parts: Part[]; seller: Seller }) {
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
      case 'seller':
        return sellerDetails(seller, getLocale())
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

function WithdrawalForm({ seller }: { seller: Seller }) {
  const { title, lines } = withdrawalForm(seller, getLocale())
  return (
    <Stack
      sx={{
        gap: 1,
        p: 2,
        border: `2px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
      }}
    >
      <Typography variant="h3" sx={{ fontSize: 16 }}>
        {title}
      </Typography>
      {lines.map((line) => (
        <Typography key={line} sx={{ overflowWrap: 'anywhere' }}>
          {line}
        </Typography>
      ))}
    </Stack>
  )
}

function Blocks({ blocks, seller }: { blocks: Block[]; seller: Seller }) {
  return blocks.map((block, index) => {
    switch (block.kind) {
      case 'paragraph':
        return (
          <Typography key={index}>
            <Parts parts={block.parts} seller={seller} />
          </Typography>
        )
      case 'list':
        return (
          <Box
            key={index}
            component="ul"
            sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.75 }}
          >
            {block.items.map((item, i) => (
              <Typography key={i} component="li">
                <Parts parts={item} seller={seller} />
              </Typography>
            ))}
          </Box>
        )
      case 'withdrawal-form':
        return <WithdrawalForm key={index} seller={seller} />
    }
  })
}

type Props = {
  /** Where the reader came from (`?from=`); only a path in this app counts. */
  from?: string | undefined
} & (
  | { kind: Extract<LegalKind, 'privacy'> }
  /** The terms of sale name the seller. */
  | { kind: Extract<LegalKind, 'terms'>; seller: Seller }
)

export function LegalDocumentView(props: Props) {
  const { kind, from } = props
  // The privacy notice has no part for the seller.
  const seller = props.kind === 'terms' ? props.seller : sellerFrom({})
  const doc = legalDocument(kind, getLocale())
  const back = backTarget(from)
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
          <Parts parts={doc.intro} seller={seller} />
        </Typography>
        {doc.sections.map((section) => (
          <Stack
            key={section.heading}
            id={section.id}
            component="section"
            sx={{ gap: 1.25, scrollMarginTop: 16 }}
          >
            <Typography variant="h3" component="h2" sx={{ fontSize: 18 }}>
              {section.heading}
            </Typography>
            <Blocks blocks={section.blocks} seller={seller} />
          </Stack>
        ))}
      </Stack>
    </Page>
  )
}
