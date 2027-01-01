// /plus: buying Kotivalo Plus (openspec: plus-subscription, "The purchase
// page"; the layout was agreed in #185): the benefits, the price as two
// choices, the terms and their checkbox above the button, and the seller. It
// sells only what Plus has now.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormHelperText from '@mui/material/FormHelperText'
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
import { formatMoney } from '#/lib/format'
import {
  plusPrice,
  plusYearlySaving,
  type PlusInterval,
} from '#/lib/plus-price'
import { reasonText } from '#/lib/reasons'
import { SELLER, type Seller } from '#/lib/seller'
import { m } from '#/paraglide/messages.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { getLocale } from '#/paraglide/runtime.js'
import { plusBenefits } from './benefits'
import { startPlusPurchase } from './functions'
import { sellerLines } from './seller-lines'
import { SubscriptionHeader } from './SubscriptionHeader'
import { useProviderPage } from './use-provider-page'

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

export function PurchasePage(props: { onBack: () => void; seller?: Seller }) {
  const { seller = SELLER } = props
  const [interval, setInterval] = useState<PlusInterval>('year')
  const [accepted, setAccepted] = useState(false)
  const [refused, setRefused] = useState(false)
  const priceId = useId()
  const sellerId = useId()
  const reasonId = useId()
  const missing = refused && !accepted
  const { busy, alert, go } = useProviderPage(() =>
    startPlusPurchase({ data: { interval, termsAccepted: true } }),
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
          {plusBenefits(getLocale()).map(({ title, text }) => (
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
        <Typography variant="body2">{m.plus_purchase_payment()}</Typography>
        <Stack>
          <FormControlLabel
            control={
              <Checkbox
                checked={accepted}
                onChange={(event) => {
                  setAccepted(event.target.checked)
                }}
                slotProps={{
                  input: {
                    'aria-invalid': missing,
                    'aria-describedby': missing ? reasonId : undefined,
                  },
                }}
              />
            }
            label={m.plus_purchase_accept()}
            sx={{ minHeight: 44, mr: 0 }}
          />
          {missing ? (
            <FormHelperText id={reasonId} error role="alert">
              {reasonText('terms_not_accepted').text}
            </FormHelperText>
          ) : null}
          <Link
            href="/terms?from=%2Fplus"
            sx={{ alignSelf: 'flex-start', fontWeight: 800, py: 1.25 }}
          >
            {m.legal_terms_link()}
          </Link>
        </Stack>
        <Stack>
          <Typography variant="body2">
            {m.plus_purchase_sale_terms()}
          </Typography>
          <Link
            href="/terms?from=%2Fplus#myyntiehdot"
            sx={{ alignSelf: 'flex-start', fontWeight: 800, py: 1.25 }}
          >
            {m.plus_purchase_sale_terms_link()}
          </Link>
        </Stack>
        {alert === undefined ? null : <ReasonAlert reason={alert} />}
        <Button
          size="large"
          loading={busy}
          loadingPosition="start"
          onClick={() => {
            if (!accepted) {
              setRefused(true)
              return
            }
            void go()
          }}
          sx={{ minHeight: 56, fontSize: 17 }}
        >
          {m.plus_buy()}
        </Button>
        <Stack component="section" aria-labelledby={sellerId} sx={{ gap: 0.5 }}>
          <Typography id={sellerId} variant="h3" component="h2">
            {m.plus_seller_heading()}
          </Typography>
          {sellerLines(seller, getLocale()).map((line) => (
            <Typography key={line} variant="body2" color="text.secondary">
              {line}
            </Typography>
          ))}
        </Stack>
      </Stack>
    </Page>
  )
}
