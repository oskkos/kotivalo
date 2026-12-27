// A PDF in the browser's own viewer inside the page, from 1200 px (openspec:
// documents, "A document's file on the page on wide screens"). The file's own
// Content-Security-Policy sandboxes it. A lazy frame that isn't displayed is
// not fetched, so a phone doesn't download the file. A browser that can't
// show a PDF in a frame leaves it empty: keep a button that opens the PDF
// beside it.
import Box from '@mui/material/Box'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'

export function PdfPreview(props: {
  src: string
  /** The frame's name for a screen reader. */
  title: string
  /** A CSS height. */
  height: string | number
}) {
  return (
    <Box
      component="iframe"
      src={props.src}
      title={props.title}
      loading="lazy"
      sx={{
        display: { xs: 'none', lg: 'block' },
        width: '100%',
        height: props.height,
        border: 0,
        borderRadius: `${String(radii.tile)}px`,
        bgcolor: roles.tint.sand,
      }}
    />
  )
}
