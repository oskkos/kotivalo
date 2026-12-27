// A flat's documents page (Design canvas: Dokumentit): the documents grouped
// by kind, with filter buttons; owners add and see their storage use
// (openspec: documents, "The documents page").
import { recordingNote } from '#/features/plus/recording-note'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { CurrentLink } from '#/components/CurrentLink'
import { DetailsPanel } from '#/components/DetailsPanel'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import type { DocumentRow } from './document.repository.server'
import type { DocumentsView } from './documents.server'
import {
  documentLine,
  groupDocuments,
  groupHeading,
  shownGroup,
  type DocumentGroup,
} from './kinds'
import { FlatPageHeader } from '#/components/FlatPageHeader'
import { Page } from '#/components/Page'

interface Props {
  view: DocumentsView
  onBack: () => void
  /** The group in the address. */
  group?: DocumentGroup
  onGroup: (group: DocumentGroup | undefined) => void
  /**
   * The document open at its own address: beside the list from 1200 px, and
   * alone in a narrower window (openspec: documents, "A document beside the
   * documents on wide screens").
   */
  selected?: {
    id: string
    details: ReactNode
    /**
     * Without the list also on wide screens: a read paper needs the width for
     * its file and its reading ("A read paper beside its file on wide
     * screens").
     */
    alone?: boolean
  }
}

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
} as const

const ButtonLink = createLink(Button)

const PLUS = 'M12 5 V19 M5 12 H19'
const FILE = 'M7 3 H14 L18 7 V21 H7 Z M14 3 V7 H18'

export function Icon(props: { path: string; size?: number }) {
  const size = props.size ?? 24
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={props.path} />
    </svg>
  )
}

/** One document in a list: name, then kind, date and size. */
export function DocumentRowItem(props: {
  document: DocumentRow
  propertyId: string
  first: boolean
  /** The chosen group, which stays when the document opens. */
  group?: DocumentGroup
  /** The document is open beside the list. */
  current?: boolean
  /** False beside an open document: the list stays where it is. */
  resetScroll?: boolean
}) {
  const { document, current = false } = props
  return (
    <Box
      component="li"
      sx={{
        borderTop: props.first ? 'none' : `1px solid ${roles.line.divider}`,
      }}
    >
      <CurrentLink
        to="/properties/$propertyId/documents/$documentId"
        params={{ propertyId: props.propertyId, documentId: document.id }}
        search={{ group: props.group }}
        current={current}
        resetScroll={props.resetScroll}
        underline="none"
        sx={{
          bgcolor: current ? 'tint.yellow' : undefined,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          minHeight: 64,
          px: 1.75,
          py: 1,
          color: 'text.primary',
        }}
      >
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: '19px',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: roles.tint.lavender,
          }}
        >
          <Icon path={FILE} size={18} />
        </Box>
        <Stack sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: 15, fontWeight: 900 }}>
            {document.name}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {documentLine(document).join(' · ')}
          </Typography>
        </Stack>
      </CurrentLink>
    </Box>
  )
}

export function DocumentsPage(props: Props) {
  const { view } = props
  // An owner of a read-only flat sees the data but adds nothing (plus).
  const canRecord = view.canRecord
  const { selected } = props
  const groups = groupDocuments(view.documents)
  const filter = shownGroup(groups, props.group)
  const shown = filter
    ? groups.filter((entry) => entry.group === filter)
    : groups
  // An open document takes the list's place below `lg`.
  const alone = selected?.alone ?? false
  const listOnly = {
    display: {
      xs: selected ? 'none' : 'flex',
      lg: alone ? 'none' : 'flex',
    },
    flexDirection: 'column',
  } as const
  return (
    <Page width={selected ? 'wide' : 'page'}>
      <Box sx={listOnly}>
        <FlatPageHeader
          title={m.documents_title()}
          line={view.property.streetAddress}
          backLabel={m.amounts_back()}
          onBack={props.onBack}
          wideActions={
            canRecord ? (
              <ButtonLink
                to="/properties/$propertyId/documents/new"
                params={{ propertyId: view.property.id }}
                variant="contained"
                startIcon={<Icon path={PLUS} size={20} />}
                sx={{ minHeight: 44, borderRadius: 999, px: 2.5 }}
              >
                {m.documents_new()}
              </ButtonLink>
            ) : undefined
          }
        />
      </Box>
      <Box
        component="main"
        sx={{
          flex: 1,
          display: { xs: 'flex', lg: 'grid' },
          flexDirection: 'column',
          gridTemplateColumns: {
            lg: selected && !alone ? '300px minmax(0, 1fr)' : 'minmax(0, 1fr)',
          },
          alignItems: { lg: 'start' },
          columnGap: 2.5,
          px: { xs: selected ? 0 : 2.5, lg: 2.5 },
          pt: { xs: selected ? 0 : 1.25, lg: 1.25 },
          pb: { xs: selected ? 0 : 3, lg: 3 },
        }}
      >
        <Stack sx={{ ...listOnly, gap: 1.5, minWidth: 0 }}>
          {groups.length === 0 ? (
            <Stack
              component="section"
              sx={{
                ...card,
                px: 2.5,
                py: 3,
                gap: 1.25,
                alignItems: 'center',
                textAlign: 'center',
              }}
            >
              <Typography variant="h3" component="h2" sx={{ fontSize: 17 }}>
                {m.documents_empty_title()}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {m.documents_empty_text()}
              </Typography>
            </Stack>
          ) : (
            <>
              <Stack
                role="group"
                aria-label={m.documents_filter()}
                direction="row"
                sx={{ gap: 1, flexWrap: 'wrap' }}
              >
                {[undefined, ...groups.map((entry) => entry.group)].map(
                  (group) => {
                    const pressed = group === filter
                    return (
                      <Button
                        key={group ?? 'all'}
                        variant={pressed ? 'contained' : 'outlined'}
                        aria-pressed={pressed}
                        onClick={() => {
                          props.onGroup(group)
                        }}
                        sx={{ borderRadius: 999, minHeight: 44, px: 2.25 }}
                      >
                        {group ? groupHeading[group]() : m.documents_all()}
                      </Button>
                    )
                  },
                )}
              </Stack>
              {shown.map((entry) => (
                <Stack
                  key={entry.group}
                  component="section"
                  aria-label={groupHeading[entry.group]()}
                  sx={{ gap: 0.75 }}
                >
                  <Typography
                    variant="h3"
                    component="h2"
                    sx={{ fontSize: 15, mt: 0.5 }}
                  >
                    {groupHeading[entry.group]()}
                  </Typography>
                  <Box
                    component="ul"
                    sx={{
                      ...card,
                      m: 0,
                      p: 0,
                      listStyle: 'none',
                      overflow: 'hidden',
                    }}
                  >
                    {entry.documents.map((document, i) => (
                      <DocumentRowItem
                        key={document.id}
                        document={document}
                        propertyId={view.property.id}
                        first={i === 0}
                        group={filter}
                        current={document.id === selected?.id}
                        resetScroll={selected ? false : undefined}
                      />
                    ))}
                  </Box>
                </Stack>
              ))}
            </>
          )}
          {recordingNote(view) ? (
            <Typography variant="body2" color="text.secondary">
              {recordingNote(view)}
            </Typography>
          ) : null}
        </Stack>
        {selected ? (
          <DetailsPanel key={selected.id}>{selected.details}</DetailsPanel>
        ) : null}
      </Box>
      {canRecord && !selected ? (
        <Box
          component="footer"
          sx={{
            display: { lg: 'none' },
            position: 'sticky',
            bottom: 0,
            px: 2.5,
            pt: 1.5,
            pb: 3.5,
            bgcolor: 'background.default',
            borderTop: `1px solid ${roles.line.card}`,
          }}
        >
          <ButtonLink
            to="/properties/$propertyId/documents/new"
            params={{ propertyId: view.property.id }}
            variant="contained"
            fullWidth
            startIcon={<Icon path={PLUS} size={20} />}
            sx={{ minHeight: 56, borderRadius: 999, fontSize: 17 }}
          >
            {m.documents_new()}
          </ButtonLink>
        </Box>
      ) : null}
    </Page>
  )
}
