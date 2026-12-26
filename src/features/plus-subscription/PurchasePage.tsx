// /plus: buying Kotivalo Plus (openspec: plus-subscription, "The purchase
// page"; the layout was agreed in #185): the benefits, the price as two
// choices, the terms above the button, and what is coming in a card of its
// own.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Link from '@mui/material/Link'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useState } from 'react'
import { CheckMark } from '#/components/CheckMark'
import { Page } from '#/components/Page'
import { PlusMark } from '#/components/PlusMark'
import { ReasonAlert } from '#/components/ReasonAlert'
import { formatFileSize, formatMoney } from '#/lib/format'
import {
  plusPrice,
  plusYearlySaving,
  type PlusInterval,
} from '#/lib/plus-price'
import { m } from '#/paraglide/messages.js'
import { PLUS_STORAGE_BYTES } from '#/server/files/quota'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { AI_PAGES_PER_DAY } from '#/lib/receipt-reading'
import { AI_QUESTIONS_PER_DAY } from '#/lib/tax-help'
import { startPlusPurchase } from './functions'
import { SubscriptionHeader } from './SubscriptionHeader'
import { useProviderPage } from './use-provider-page'

const benefits = () => [
  { title: m.plus_benefit_flats_title(), text: m.plus_benefit_flats_text() },
  {
    title: m.plus_benefit_reminders_title(),
    text: m.plus_benefit_reminders_text(),
  },
  {
    title: m.plus_benefit_receipts_title(),
    text: m.plus_benefit_receipts_text({ pages: String(AI_PAGES_PER_DAY) }),
  },
  {
    title: m.plus_benefit_invoices_title(),
    text: m.plus_benefit_invoices_text(),
  },
  {
    title: m.plus_benefit_tax_title(),
    text: m.plus_benefit_tax_text({ questions: String(AI_QUESTIONS_PER_DAY) }),
  },
  { title: m.plus_benefit_owners_title(), text: m.plus_benefit_owners_text() },
  {
    title: m.plus_benefit_statistics_title({
      storage: formatFileSize(PLUS_STORAGE_BYTES),
    }),
    text: m.plus_benefit_statistics_text(),
  },
]

function PriceChoice(props: {
  interval: PlusInterval
  label: string
  note?: string
  selected: boolean
}) {
  return (
    <FormControlLabel
      value={props.interval}
      control={<Radio sx={{ p: 0.75 }} />}
      label={
        <Stack component="span">
          <Typography component="span" sx={{ fontWeight: 800 }}>
            {props.label}
          </Typography>
          <Typography component="span" sx={{ fontSize: 20, fontWeight: 900 }}>
            {formatMoney(plusPrice(props.interval))}
          </Typography>
          {props.note === undefined ? null : (
            <Typography
              component="span"
              variant="body2"
              color="text.secondary"
              sx={{ fontWeight: 800 }}
            >
              {props.note}
            </Typography>
          )}
        </Stack>
      }
      sx={{
        m: 0,
        p: 1.25,
        alignItems: 'flex-start',
        bgcolor: props.selected ? 'tint.yellow' : 'background.paper',
        border: `2px solid ${props.selected ? roles.primary.main : roles.line.field}`,
        borderRadius: `${String(radii.card)}px`,
      }}
    />
  )
}

export function PurchasePage(props: { onBack: () => void }) {
  const [interval, setInterval] = useState<PlusInterval>('year')
  const priceId = useId()
  const comingId = useId()
  const { busy, alert, go } = useProviderPage(() =>
    startPlusPurchase({ data: { interval } }),
  )

  return (
    <Page width="form">
      <SubscriptionHeader
        title="Kotivalo Plus"
        back={m.account_delete_back()}
        onBack={props.onBack}
      />
      <Stack component="main" sx={{ gap: 2.5, px: 2.5, pt: 1.25, pb: 4 }}>
        <Stack direction="row" sx={{ gap: 1.5, alignItems: 'center' }}>
          <PlusMark size={40} />
          <Typography variant="h2" component="p" sx={{ fontSize: 20 }}>
            {m.plus_purchase_lead()}
          </Typography>
        </Stack>
        <Stack component="ul" sx={{ gap: 1.5, m: 0, p: 0, listStyle: 'none' }}>
          {benefits().map(({ title, text }) => (
            <Stack
              component="li"
              direction="row"
              key={title}
              sx={{ gap: 1.25, alignItems: 'flex-start' }}
            >
              <Box sx={{ pt: 0.25, flexShrink: 0 }}>
                <CheckMark />
              </Box>
              <Box>
                <Typography sx={{ fontWeight: 900 }}>{title}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {text}
                </Typography>
              </Box>
            </Stack>
          ))}
        </Stack>
        <Stack sx={{ gap: 1 }}>
          <Typography id={priceId} variant="h3" component="h2">
            {m.plus_price_label()}
          </Typography>
          <RadioGroup
            aria-labelledby={priceId}
            value={interval}
            onChange={(event) => {
              setInterval(event.target.value === 'month' ? 'month' : 'year')
            }}
            sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}
          >
            <PriceChoice
              interval="year"
              label={m.plus_interval_year()}
              note={m.plus_saving({ amount: formatMoney(plusYearlySaving()) })}
              selected={interval === 'year'}
            />
            <PriceChoice
              interval="month"
              label={m.plus_interval_month()}
              selected={interval === 'month'}
            />
          </RadioGroup>
        </Stack>
        <Typography variant="body2">{m.plus_purchase_terms()}</Typography>
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
        <Button
          size="large"
          loading={busy}
          loadingPosition="start"
          onClick={() => {
            void go()
          }}
          sx={{ minHeight: 56, fontSize: 17 }}
        >
          {m.plus_buy()}
        </Button>
        <Link
          href="/terms"
          sx={{ alignSelf: 'center', fontWeight: 800, py: 1.25 }}
        >
          {m.legal_terms_link()}
        </Link>
        <Stack
          component="section"
          aria-labelledby={comingId}
          sx={{
            gap: 1,
            bgcolor: 'background.paper',
            border: `1px dashed ${roles.line.dashed}`,
            borderRadius: `${String(radii.card)}px`,
            p: 2,
          }}
        >
          <Typography id={comingId} variant="h3" component="h2">
            {m.plus_coming_title()}
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {[m.front_page_coming_lease(), m.front_page_coming_tenant()].map(
              (text) => (
                <Typography component="li" key={text} variant="body2">
                  {text}
                </Typography>
              ),
            )}
          </Box>
          <Typography variant="body2" color="text.secondary">
            {m.plus_coming_note()}
          </Typography>
        </Stack>
      </Stack>
    </Page>
  )
}
