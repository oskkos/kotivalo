// The row "3 asiaa vaatii huomiota" on the flats list in a window narrower
// than 1200 px, and the dialog it opens (openspec: attention, "The attention
// row on narrow screens"). From 1200 px the card shows the list instead.
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'
import { useId, useState } from 'react'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { AttentionList } from './AttentionList'
import type { AttentionItem } from './items'

export function AttentionRow(props: { items: readonly AttentionItem[] }) {
  const [open, setOpen] = useState(false)
  const titleId = useId()
  return (
    <>
      <ButtonBase
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true)
        }}
        sx={{
          display: { xs: 'flex', lg: 'none' },
          width: '100%',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          px: 2,
          py: 1.5,
          minHeight: 44,
          textAlign: 'left',
          bgcolor: 'tint.yellow',
          border: `1px solid ${roles.line.yellow}`,
          borderRadius: `${String(radii.card)}px`,
        }}
      >
        <Typography variant="subtitle1" component="span">
          {m.attention_count({ count: props.items.length })}
        </Typography>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={{ flexShrink: 0 }}
        >
          <path d="M9 6 L15 12 L9 18" />
        </svg>
      </ButtonBase>
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false)
        }}
        aria-labelledby={titleId}
        fullWidth
      >
        <DialogTitle
          id={titleId}
          sx={{ fontSize: 20, fontWeight: 900, lineHeight: 1.3 }}
        >
          {m.attention_title()}
        </DialogTitle>
        <DialogContent>
          <AttentionList
            items={props.items}
            onSelect={() => {
              setOpen(false)
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button
            variant="text"
            onClick={() => {
              setOpen(false)
            }}
          >
            {m.property_close()}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
