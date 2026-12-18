// The rent invoice card on the Tenancy page (openspec: rent-invoices, "The
// rent invoice card on the tenancy page", "Rent invoices come with Kotivalo
// Plus"): the payee's account and the reference with its RF form, and the
// buttons the user's role allows; on a flat no Plus covers, a line with the
// Plus mark instead.
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { PlusLine } from '#/components/PlusMark'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { groupIban } from './iban'
import { groupReference, groupRf } from './reference'
import type { RentInvoiceCard as CardView } from './rent-invoices.server'

const frame = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
  gap: 0.75,
  px: 2,
  py: 1.75,
} as const

interface Props {
  card: CardView
  /** Owners: opens the account form. */
  onEdit: () => void
  /** Owners and members with recording rights: opens the download dialog. */
  onDownload?: () => void
}

/** A line of the card: the label, the value and an optional copy button. */
function Row(props: {
  label: string
  value: string
  copy?: { label: string; text: string }
}) {
  const [copied, setCopied] = useState(false)
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
      <Stack sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" color="text.secondary">
          {props.label}
        </Typography>
        <Typography
          sx={{ fontSize: 15, fontWeight: 900, overflowWrap: 'anywhere' }}
        >
          {props.value}
        </Typography>
      </Stack>
      {props.copy ? (
        <Button
          variant="text"
          aria-label={props.copy.label}
          sx={{ minHeight: 44, minWidth: 44, flexShrink: 0 }}
          onClick={() => {
            const text = props.copy?.text ?? ''
            void navigator.clipboard.writeText(text).then(() => {
              setCopied(true)
              setTimeout(() => {
                setCopied(false)
              }, 2000)
            })
          }}
        >
          {copied ? m.rent_invoice_copied() : m.rent_invoice_copy()}
        </Button>
      ) : null}
    </Stack>
  )
}

export function RentInvoiceCard({ card, onEdit, onDownload }: Props) {
  const { account } = card
  return (
    <Stack component="section" aria-labelledby="rent-invoice-title" sx={frame}>
      <Typography
        id="rent-invoice-title"
        component="h2"
        sx={{ fontSize: 15, fontWeight: 900 }}
      >
        {m.rent_invoice_card_title()}
      </Typography>
      {!card.covered ? (
        <PlusLine>{m.rent_invoice_plus_line()}</PlusLine>
      ) : account ? (
        <>
          <Row label={m.rent_invoice_payee()} value={account.holder} />
          <Row label={m.rent_invoice_iban()} value={groupIban(account.iban)} />
          <Row
            label={m.rent_invoice_reference()}
            value={groupReference(account.reference)}
            copy={{
              label: m.rent_invoice_copy_reference(),
              text: account.reference,
            }}
          />
          <Row
            label={m.rent_invoice_rf()}
            value={groupRf(account.rf)}
            copy={{ label: m.rent_invoice_copy_rf(), text: account.rf }}
          />
        </>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {card.canEdit
            ? m.rent_invoice_card_empty()
            : m.rent_invoice_card_empty_member()}
        </Typography>
      )}
      {card.covered && (card.canEdit || (account && card.canDownload)) ? (
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', pt: 0.5 }}>
          {card.canEdit ? (
            <Button
              variant="outlined"
              sx={{ minHeight: 44, px: 2 }}
              onClick={onEdit}
            >
              {account ? m.rent_invoice_card_edit() : m.rent_invoice_card_add()}
            </Button>
          ) : null}
          {account && card.canDownload && onDownload ? (
            <Button sx={{ minHeight: 44, px: 2 }} onClick={onDownload}>
              {m.rent_invoice_card_download()}
            </Button>
          ) : null}
        </Stack>
      ) : null}
    </Stack>
  )
}
