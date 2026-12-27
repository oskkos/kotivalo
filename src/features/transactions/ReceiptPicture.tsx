// The entry form's receipt beside its fields from 1200 px (openspec:
// transactions, "The receipt beside the entry form on wide screens"). A
// chosen file is shown from the browser's memory; a stored one from its
// address.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useState } from 'react'
import { ImageViewer } from '#/components/ImageViewer'
import { PdfPreview } from '#/components/PdfPreview'
import { formatFileSize } from '#/lib/format'
import { isUploadType } from '#/lib/resize-image'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { receiptUrl } from './labels'

const PDF = 'application/pdf'
const HEIGHT = 'calc(100dvh - 190px)'

/** An address for a file in the browser's memory, freed with the file. */
function useFileUrl(file: File | undefined): string | undefined {
  const [shown, setShown] = useState<{ file: File; url: string }>()
  useEffect(() => {
    // Only what an upload may be: a page or an SVG would run in the app's
    // origin if its address were opened.
    if (!file || !isUploadType(file)) {
      return
    }
    const url = URL.createObjectURL(file)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address must be freed with the effect
    setShown({ file, url })
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [file])
  // Never the previous file's address, which is already freed.
  return shown?.file === file ? shown?.url : undefined
}

export function ReceiptPicture(props: {
  /** The file chosen in the form. */
  file: File | undefined
  /** The edited entry's stored receipt, when no file replaces it. */
  kept: {
    id: string
    filename: string
    contentType: string
    size: number
  } | null
}) {
  const { file, kept } = props
  const [open, setOpen] = useState(false)
  const fileUrl = useFileUrl(file)
  const name = file?.name ?? kept?.filename ?? ''
  const size = file?.size ?? kept?.size ?? 0
  const isPdf = (file ? file.type : kept?.contentType) === PDF
  const src = file ? fileUrl : kept ? receiptUrl(kept.id) : undefined
  return (
    <Stack
      component="section"
      aria-label={m.transactions_receipt()}
      sx={{
        display: { xs: 'none', lg: 'flex' },
        gap: 1,
        minWidth: 0,
        position: 'sticky',
        top: 16,
        bgcolor: roles.tint.lavender,
        borderRadius: `${String(radii.card)}px`,
        p: 1.5,
      }}
    >
      <Typography variant="body2" noWrap sx={{ fontWeight: 800, px: 0.5 }}>
        {m.transactions_receipt_meta({ name, size: formatFileSize(size) })}
      </Typography>
      {src === undefined ? (
        <Box sx={{ height: HEIGHT }} />
      ) : isPdf ? (
        <>
          <PdfPreview
            src={src}
            title={m.documents_pdf_frame({ name })}
            height={HEIGHT}
          />
          <Button
            variant="text"
            component="a"
            href={src}
            target="_blank"
            rel="noopener"
          >
            {m.transactions_open_pdf()}
          </Button>
        </>
      ) : (
        <>
          <ButtonBase
            aria-label={m.transactions_open_receipt()}
            aria-haspopup="dialog"
            onClick={() => {
              setOpen(true)
            }}
            sx={{
              height: HEIGHT,
              borderRadius: `${String(radii.tile)}px`,
              overflow: 'hidden',
            }}
          >
            <Box
              component="img"
              // Not fetched where the picture is hidden, on a phone.
              loading="lazy"
              src={src}
              alt={m.transactions_receipt_alt({ name })}
              sx={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          </ButtonBase>
          <ImageViewer
            src={src}
            downloadHref={kept && !file ? receiptUrl(kept.id, true) : src}
            downloadName={file?.name}
            filename={name}
            title={m.transactions_receipt()}
            alt={m.transactions_receipt_alt({ name })}
            closeLabel={m.transactions_close()}
            downloadLabel={m.transactions_download()}
            open={open}
            onClose={() => {
              setOpen(false)
            }}
          />
        </>
      )}
    </Stack>
  )
}
