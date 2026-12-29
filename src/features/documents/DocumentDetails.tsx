// A document's details (Design canvas: "Dokumentin tiedot"): a preview, its
// name, kind and date, the file, who added it and, for a lease, its tenancy;
// Download for everyone, Edit and Delete for owners (openspec: documents,
// "Document details", "Viewing and downloading a document"). The documents
// page renders them as its panel, which fills the page below 1200 px.
import { personName } from '#/lib/person-name'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState, type ReactNode } from 'react'
import { DetailsHeader } from '#/components/DetailsPanel'
import { ImageViewer } from '#/components/ImageViewer'
import { PdfPreview } from '#/components/PdfPreview'
import type { Property } from '#/features/properties/property'
import { formatDate, formatDay, formatFileSize } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import type { PropertyRole } from '#/server/db/schema'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { DeleteDocumentDialog } from './DeleteDocumentDialog'
import type { DocumentDetails as Details } from './document.repository.server'
import { Icon } from './DocumentsPage'
import { categoryLabel, documentUrl, kindLabel } from './kinds'
import { tenantNames } from '#/lib/tenant-names'

interface Props {
  document: Details
  property: Property
  role: PropertyRole
  /** The user may edit and delete it: an owner within their plan. */
  canRecord: boolean
  /** Whether the signed-in user added it, shown as "You". */
  addedByYou: boolean
  onBack: () => void
  onClose: () => void
  /** The edit button, for owners. */
  editAction?: ReactNode
  /** A card below the details, e.g. a charge invoice's reading. */
  card?: ReactNode
  /** The card shows a reading: the file stays beside it on wide screens. */
  read?: boolean
  /** After deleting the document. */
  onDeleted: () => Promise<void>
}

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
} as const

/** The file's height beside the list. */
const FILE_HEIGHT = 'clamp(360px, 62vh, 760px)'

const DOWNLOAD = 'M12 4 V15 M7 10 L12 15 L17 10 M5 20 H19'

function Row(props: { label: string; value: string; first?: boolean }) {
  return (
    <Stack
      direction="row"
      sx={{
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 2,
        minHeight: 46,
        borderTop: props.first ? 'none' : `1px solid ${roles.line.divider}`,
      }}
    >
      <Typography
        variant="body2"
        sx={{ fontWeight: 700, color: 'text.secondary', flexShrink: 0 }}
      >
        {props.label}
      </Typography>
      <Typography
        variant="body2"
        sx={{
          fontWeight: 800,
          textAlign: 'right',
          minWidth: 0,
          overflowWrap: 'anywhere',
        }}
      >
        {props.value}
      </Typography>
    </Stack>
  )
}

/**
 * The details' two columns: from `xl` the file beside the facts, and for a
 * read paper from `lg` the file beside its reading, the facts and the actions.
 */
const COLUMNS = {
  facts: {
    display: { xs: 'flex', xl: 'grid' },
    gridTemplateColumns: 'minmax(0, 1fr) 280px',
    gridTemplateRows: 'auto auto auto auto 1fr auto',
    alignItems: { xl: 'start' },
  },
  reading: {
    display: { xs: 'flex', lg: 'grid' },
    // Room for the comparison's four columns at 1200 px.
    gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 6fr)',
    gridTemplateRows: 'auto auto auto auto 1fr',
    alignItems: { lg: 'start' },
  },
} as const

export function DocumentDetails(props: Props) {
  const { document } = props
  const [viewing, setViewing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const isPdf = document.contentType === 'application/pdf'
  const owner = props.canRecord
  const adder = props.addedByYou
    ? m.sharing_you()
    : personName(document.uploadedBy.name)
  return (
    <>
      <DetailsHeader
        title={document.name}
        backLabel={m.documents_back()}
        closeLabel={m.documents_close()}
        onBack={props.onBack}
        onClose={props.onClose}
      />
      <Box
        sx={{
          flex: 1,
          flexDirection: 'column',
          ...COLUMNS[props.read ? 'reading' : 'facts'],
          gap: 1.75,
          columnGap: 2.5,
          px: 2.5,
          pt: 0.5,
          pb: 3,
        }}
      >
        {isPdf ? (
          <Stack
            sx={{
              gap: 1,
              gridColumn: 1,
              gridRow: '1 / span 5',
              position: { lg: 'sticky' },
              top: { lg: 12 },
            }}
          >
            <PdfPreview
              src={documentUrl(document.id)}
              title={m.documents_pdf_frame({ name: document.name })}
              height={FILE_HEIGHT}
            />
            <Button
              variant="outlined"
              href={documentUrl(document.id)}
              target="_blank"
              rel="noopener"
              sx={{
                height: { xs: 120, lg: 44 },
                borderRadius: `${String(radii.card)}px`,
                flexDirection: 'column',
                bgcolor: roles.tint.sand,
              }}
            >
              <Typography variant="body2">{m.documents_open_pdf()}</Typography>
            </Button>
          </Stack>
        ) : (
          <ButtonBase
            onClick={() => {
              setViewing(true)
            }}
            aria-label={m.documents_preview_alt({ name: document.name })}
            sx={{
              gridColumn: 1,
              gridRow: '1 / span 5',
              height: { xs: 214, lg: FILE_HEIGHT },
              position: { lg: 'sticky' },
              top: { lg: 12 },
              borderRadius: `${String(radii.card)}px`,
              bgcolor: roles.tint.sand,
              overflow: 'hidden',
            }}
          >
            <Box
              component="img"
              src={documentUrl(document.id)}
              alt=""
              sx={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
            />
          </ButtonBase>
        )}
        <Box
          sx={{
            ...card,
            gridColumn: 2,
            border: { xs: card.border, lg: 0 },
            px: { xs: 2, lg: 0 },
          }}
        >
          <Row
            first
            label={m.documents_kind()}
            value={kindLabel[document.kind]()}
          />
          {document.category ? (
            <Row
              label={m.documents_category()}
              value={categoryLabel[document.category]()}
            />
          ) : null}
          <Row label={m.documents_date()} value={formatDate(document.date)} />
          {document.kind === 'lease' && document.tenants ? (
            <Row
              label={m.documents_tenancy()}
              value={m.documents_tenancy_of({
                name: tenantNames(document.tenants),
              })}
            />
          ) : null}
          <Row
            label={m.documents_file()}
            value={`${document.filename} · ${formatFileSize(document.size)}`}
          />
        </Box>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ gridColumn: 2 }}
        >
          {m.documents_added_by({
            name: adder,
            date: formatDay(document.createdAt),
          })}
        </Typography>
        {props.card ? (
          <Box
            sx={
              props.read
                ? { gridColumn: 2, gridRow: 1 }
                : { gridColumn: '1 / -1', gridRow: 6 }
            }
          >
            {props.card}
          </Box>
        ) : null}
        <Box
          sx={{
            mt: { xs: 'auto', xl: 0 },
            gridColumn: 2,
            display: 'grid',
            gridTemplateColumns: {
              xs: owner && props.editAction ? '1fr 1fr' : '1fr',
              xl: '1fr',
            },
            gap: 1.25,
          }}
        >
          <Button
            variant="outlined"
            href={documentUrl(document.id, true)}
            startIcon={<Icon path={DOWNLOAD} size={18} />}
            sx={{ minHeight: 52, borderRadius: 999 }}
          >
            {m.documents_download()}
          </Button>
          {owner ? props.editAction : null}
        </Box>
        {owner ? (
          <Button
            variant="text"
            color="error"
            onClick={() => {
              setDeleting(true)
            }}
            sx={{
              alignSelf: 'flex-start',
              gridColumn: 2,
              justifySelf: 'start',
            }}
          >
            {m.documents_delete()}
          </Button>
        ) : null}
      </Box>
      {isPdf ? null : (
        <ImageViewer
          src={documentUrl(document.id)}
          downloadHref={documentUrl(document.id, true)}
          filename={document.filename}
          title={m.documents_title()}
          alt={m.documents_preview_alt({ name: document.name })}
          closeLabel={m.documents_close()}
          downloadLabel={m.documents_download()}
          open={viewing}
          onClose={() => {
            setViewing(false)
          }}
        />
      )}
      {owner ? (
        <DeleteDocumentDialog
          open={deleting}
          document={document}
          onClose={() => {
            setDeleting(false)
          }}
          onDeleted={props.onDeleted}
        />
      ) : null}
    </>
  )
}
