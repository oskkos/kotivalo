// The paper clip that marks an entry with a receipt.
import Box from '@mui/material/Box'
import { m } from '#/paraglide/messages.js'

export function ReceiptMark() {
  return (
    <Box sx={{ color: 'text.secondary', display: 'flex' }}>
      <svg
        width={18}
        height={18}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        role="img"
        aria-label={m.transactions_has_receipt()}
      >
        <path d="M20 11.5 L12.5 19 a5 5 0 0 1 -7 -7 L13 4.5 a3.5 3.5 0 0 1 5 5 L10.5 17 a2 2 0 0 1 -3 -3 L14.5 7" />
      </svg>
    </Box>
  )
}
