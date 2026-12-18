// The rent invoice card with the dialogs it opens, for the Tenancy page's
// route (openspec: rent-invoices).
import { useState } from 'react'
import { RentAccountDialog } from './RentAccountDialog'
import { RentInvoiceCard } from './RentInvoiceCard'
import { RentInvoiceDialog } from './RentInvoiceDialog'
import type { RentInvoiceCard as CardView } from './rent-invoices.server'

interface Props {
  propertyId: string
  card: CardView
  /** Called after a change, to load the page's data again. */
  onChanged: () => Promise<void>
}

export function RentInvoiceSection({ propertyId, card, onChanged }: Props) {
  const [editing, setEditing] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const start = card.account
    ? { iban: card.account.iban, holder: card.account.holder, borrowed: false }
    : card.latest
      ? { ...card.latest, borrowed: true }
      : null
  return (
    <>
      <RentInvoiceCard
        card={card}
        onEdit={() => {
          setEditing(true)
        }}
        onDownload={() => {
          setDownloading(true)
        }}
      />
      {downloading ? (
        <RentInvoiceDialog
          open
          propertyId={propertyId}
          tenancyId={card.tenancyId}
          onClose={() => {
            setDownloading(false)
          }}
        />
      ) : null}
      {editing ? (
        <RentAccountDialog
          open
          propertyId={propertyId}
          tenancyId={card.tenancyId}
          start={start}
          onClose={() => {
            setEditing(false)
          }}
          onDone={async () => {
            setEditing(false)
            await onChanged()
          }}
        />
      ) : null}
    </>
  )
}
