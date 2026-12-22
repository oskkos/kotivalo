// A flat's income and costs by year and month (openspec: ledger, "The income
// and costs page"). Read-only: every row opens where it is recorded or set.
// The page follows Vastikkeet kuukausittain: year choice, a card of totals
// and a list of months.
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import { Page } from '#/components/Page'
import { YearChoice } from '#/components/YearChoice'
import { kindLabel, chargeLabel } from '#/features/recurring-amounts/labels'
import { VacantMark } from '#/features/tenancies/VacantMark'
import { categoryLabel } from '#/features/transactions/labels'
import { chargeName } from '#/lib/charge-labels'
import type { ChargeKind } from '#/lib/charges'
import { formatDate, formatMoney, formatMonthName } from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import type {
  LedgerLink,
  LedgerMonth,
  LedgerRow,
  LedgerTenth,
  RowMark,
} from './ledger'
import type { LedgerView } from './ledger.server'

type OkView = Extract<LedgerView, { ok: true }>

interface Props {
  view: OkView
  onBack: () => void
  onYear: (year: number) => void
}

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
} as const

const TextLink = createLink(Link)
const dot = ' · '

const markText: Record<RowMark, () => string> = {
  capitalised: () => m.amounts_treatment_capitalised(),
  improvement_tenths: () => m.ledger_mark_tenths(),
  acquisition_cost: () => m.transactions_deduction_acquisition_cost(),
}

function BackIcon() {
  return (
    <svg
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 5 L8 12 L15 19" />
    </svg>
  )
}

function nameOf(row: LedgerRow): string {
  const { source } = row
  switch (source.kind) {
    case 'payment':
      return source.tenantName ?? formatMonthName(source.month)
    case 'entry':
      return categoryLabel[source.category]()
    case 'deposit_damage':
      return m.flat_tax_part_deposit_damage()
    case 'month':
      if (row.part === 'maintenance_charge') {
        return kindLabel.maintenance_charge()
      }
      if (row.part === 'financing_charge') {
        return chargeLabel({ name: source.name })
      }
      return chargeName({
        kind: row.part as ChargeKind,
        description: source.name,
      })
  }
}

function detailOf(row: LedgerRow): string {
  const { source } = row
  const parts: (string | null)[] = []
  switch (source.kind) {
    case 'payment':
      parts.push(
        formatDate(row.date),
        formatMonthName(source.month),
        source.fromDeposit ? m.rent_month_from_deposit() : null,
      )
      break
    case 'entry':
      parts.push(formatDate(row.date), source.note)
      break
    case 'deposit_damage':
      parts.push(formatDate(row.date), source.tenantName)
      break
    case 'month':
      if (source.oneOff) {
        parts.push(m.month_exception_title(), source.oneOff.note)
      }
      break
  }
  return parts.filter((part) => part !== null && part !== '').join(dot)
}

/**
 * The link's target, with the flat's id. A charge or usage charge row opens
 * its one-off month form for someone who may set one, and returns here.
 */
function Opens(props: {
  link: LedgerLink
  propertyId: string
  canSetOneOff?: boolean
  children: React.ReactNode
}) {
  const { link, propertyId } = props
  const oneOff = props.canSetOneOff === true
  const sx = {
    display: 'flex',
    alignItems: 'center',
    gap: 1.5,
    minHeight: 44,
    color: 'inherit',
    textDecoration: 'none',
  } as const
  switch (link.kind) {
    case 'rent':
      return (
        <TextLink
          to="/properties/$propertyId/rent/$tenancyId/$month"
          params={{ propertyId, tenancyId: link.tenancyId, month: link.month }}
          sx={sx}
        >
          {props.children}
        </TextLink>
      )
    case 'entry':
      return (
        <TextLink
          to="/properties/$propertyId/transactions/$transactionId"
          params={{ propertyId, transactionId: link.id }}
          sx={sx}
        >
          {props.children}
        </TextLink>
      )
    case 'charge':
      return oneOff ? (
        <TextLink
          to="/properties/$propertyId/amounts/one-off"
          params={{ propertyId }}
          search={{
            charge: link.key,
            month: link.month,
            from: 'ledger',
            year: link.year,
          }}
          sx={sx}
        >
          {props.children}
        </TextLink>
      ) : (
        <TextLink
          to="/properties/$propertyId/charges"
          params={{ propertyId }}
          search={{ year: link.year }}
          sx={sx}
        >
          {props.children}
        </TextLink>
      )
    case 'usage_charge':
      return oneOff ? (
        <TextLink
          to="/properties/$propertyId/usage-charges/one-off"
          params={{ propertyId }}
          search={{
            charge: link.id,
            month: link.month,
            from: 'ledger',
            year: link.year,
          }}
          sx={sx}
        >
          {props.children}
        </TextLink>
      ) : (
        <TextLink
          to="/properties/$propertyId/usage-charges/months"
          params={{ propertyId }}
          search={{ year: link.year }}
          sx={sx}
        >
          {props.children}
        </TextLink>
      )
    case 'deposit':
      return (
        <TextLink
          to="/properties/$propertyId/tenancy/$tenancyId/deposit"
          params={{ propertyId, tenancyId: link.tenancyId }}
          sx={sx}
        >
          {props.children}
        </TextLink>
      )
  }
}

function Line(props: {
  name: string
  detail: string
  tags: string[]
  amount: number
  link: LedgerLink
  propertyId: string
  canSetOneOff?: boolean
  muted?: boolean
}) {
  return (
    <Box
      component="li"
      sx={{ px: 2, borderTop: `1px solid ${roles.line.divider}` }}
    >
      <Opens
        link={props.link}
        propertyId={props.propertyId}
        canSetOneOff={props.canSetOneOff}
      >
        <Stack sx={{ flex: 1, minWidth: 0, py: 0.75 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 800 }}>
            {props.name}
          </Typography>
          {props.detail === '' ? null : (
            <Typography variant="body2" color="text.secondary">
              {props.detail}
            </Typography>
          )}
          {props.tags.map((tag) => (
            <Typography
              key={tag}
              component="span"
              sx={{
                alignSelf: 'flex-start',
                mt: 0.375,
                px: 1,
                borderRadius: 999,
                bgcolor: roles.tint.lavender,
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              {tag}
            </Typography>
          ))}
        </Stack>
        <Typography
          sx={{
            fontSize: 15,
            fontWeight: 900,
            whiteSpace: 'nowrap',
            color: props.muted === true ? 'text.secondary' : 'text.primary',
          }}
        >
          {formatMoney(props.amount)}
        </Typography>
      </Opens>
    </Box>
  )
}

function Sums(props: { income: number; costs: number; net: number }) {
  const items = [
    [m.ledger_income(), props.income],
    [m.ledger_costs(), props.costs],
    [m.ledger_net(), props.net],
  ] as const
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'flex',
        flexWrap: 'wrap',
        columnGap: 2,
        rowGap: 0.25,
      }}
    >
      {items.map(([label, amount]) => (
        <Stack key={label} direction="row" sx={{ gap: 0.75 }}>
          <Typography component="dt" variant="body2" color="text.secondary">
            {label}
          </Typography>
          <Typography
            component="dd"
            sx={{ m: 0, fontSize: 14, fontWeight: 900 }}
          >
            {formatMoney(amount)}
          </Typography>
        </Stack>
      ))}
    </Box>
  )
}

function MonthCard(props: {
  month: LedgerMonth
  propertyId: string
  canSetOneOff: boolean
}) {
  const { month } = props
  return (
    <Box component="li" sx={{ ...card, overflow: 'hidden', listStyle: 'none' }}>
      <Stack sx={{ px: 2, py: 1.25, gap: 0.5 }}>
        <Stack
          direction="row"
          sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
        >
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 900 }}>
            {formatMonthName(month.month)}
          </Typography>
          {month.vacant ? <VacantMark /> : null}
        </Stack>
        <Sums income={month.income} costs={month.costs} net={month.net} />
      </Stack>
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {month.rows.map((row) => (
          <Line
            key={row.key}
            name={nameOf(row)}
            detail={detailOf(row)}
            tags={[
              ...(row.computed ? [m.ledger_computed()] : []),
              ...(row.mark === null ? [] : [markText[row.mark]()]),
            ]}
            amount={row.cents}
            link={row.link}
            propertyId={props.propertyId}
            canSetOneOff={props.canSetOneOff}
            muted={!row.counted}
          />
        ))}
      </Box>
    </Box>
  )
}

function TenthLines(props: {
  title: string
  tenths: readonly LedgerTenth[]
  propertyId: string
  counted: boolean
}) {
  return (
    <Box component="section" sx={{ ...card, overflow: 'hidden' }}>
      <Typography
        component="h2"
        sx={{ px: 2, py: 1.25, fontSize: 16, fontWeight: 900 }}
      >
        {props.title}
      </Typography>
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {props.tenths.map((tenth) => (
          <Line
            key={tenth.key}
            name={categoryLabel[tenth.category]()}
            detail={[
              formatDate(tenth.date),
              tenth.note,
              tenth.tenth > 0
                ? m.flat_tax_breakdown_tenth_of({ n: tenth.tenth })
                : null,
            ]
              .filter((part) => part !== null && part !== '')
              .join(dot)}
            tags={[]}
            amount={tenth.cents}
            link={tenth.link}
            propertyId={props.propertyId}
            muted={!props.counted}
          />
        ))}
      </Box>
    </Box>
  )
}

export function LedgerPage(props: Props) {
  const { view } = props
  const { ledger } = view
  const propertyId = view.property.id
  const empty =
    ledger.months.length === 0 &&
    ledger.tenths.length === 0 &&
    ledger.remainders.length === 0
  const marked = ledger.months.some((month) =>
    month.rows.some((row) => !row.counted),
  )
  const extras = [
    [m.ledger_capitalised(), view.capitalised],
    [m.ledger_damage_not_counted(), view.damageNotCounted],
  ] as const

  return (
    <Page width="page">
      <Box
        component="header"
        sx={{
          display: 'grid',
          gridTemplateColumns: '44px 1fr 44px',
          alignItems: 'center',
          px: 1.5,
          pt: 2,
          pb: 0.5,
        }}
      >
        <IconButton aria-label={m.amounts_back()} onClick={props.onBack}>
          <BackIcon />
        </IconButton>
        <Stack sx={{ alignItems: 'center', minWidth: 0 }}>
          <Typography variant="h3" component="h1" sx={{ fontSize: 18 }}>
            {m.ledger_title()}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {view.property.streetAddress}
          </Typography>
        </Stack>
      </Box>
      <Stack
        component="main"
        sx={{ flex: 1, gap: 1.5, px: 2.5, pt: 1.25, pb: 3 }}
      >
        <YearChoice
          label={m.ledger_year()}
          years={view.years}
          year={view.year}
          onYear={props.onYear}
        />
        <Stack
          component="section"
          aria-labelledby="ledger-total-title"
          sx={{ ...card, px: 2, py: 1.75, gap: 0.75 }}
        >
          <Typography
            id="ledger-total-title"
            component="h2"
            variant="body2"
            sx={{ fontWeight: 800, color: 'text.secondary' }}
          >
            {m.ledger_year_title({ year: String(view.year) })}
          </Typography>
          <Sums income={view.income} costs={view.costs} net={view.net} />
          {extras
            .filter(([, amount]) => amount > 0)
            .map(([label, amount]) => (
              <Stack
                key={label}
                direction="row"
                sx={{ justifyContent: 'space-between', gap: 1.5 }}
              >
                <Typography variant="body2" color="text.secondary">
                  {label}
                </Typography>
                <Typography sx={{ fontSize: 14, fontWeight: 900 }}>
                  {formatMoney(amount)}
                </Typography>
              </Stack>
            ))}
          {view.treatmentNotSet.length > 0 ? (
            <Typography variant="body2" color="text.secondary">
              {m.ledger_treatment_missing({
                count: view.treatmentNotSet.length,
              })}{' '}
              <TextLink
                to="/properties/$propertyId/amounts"
                params={{ propertyId }}
                sx={{ fontWeight: 800 }}
              >
                {m.ledger_treatment_missing_link()}
              </TextLink>
            </Typography>
          ) : null}
        </Stack>
        {ledger.tenths.length > 0 ? (
          <TenthLines
            title={m.ledger_tenths()}
            tenths={ledger.tenths}
            propertyId={propertyId}
            counted
          />
        ) : null}
        {ledger.remainders.length > 0 ? (
          <TenthLines
            title={m.ledger_remainders()}
            tenths={ledger.remainders}
            propertyId={propertyId}
            counted={false}
          />
        ) : null}
        {empty ? (
          <Stack component="section" sx={{ ...card, px: 2, py: 2.5, gap: 1 }}>
            <Typography component="h2" sx={{ fontSize: 17, fontWeight: 900 }}>
              {m.ledger_empty_title({ year: String(view.year) })}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {m.ledger_empty_text()}
            </Typography>
          </Stack>
        ) : (
          <Box
            component="ul"
            aria-label={m.ledger_months()}
            sx={{
              m: 0,
              p: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 1.5,
            }}
          >
            {ledger.months.map((month) => (
              <MonthCard
                key={month.month}
                month={month}
                propertyId={propertyId}
                canSetOneOff={view.canSetOneOff}
              />
            ))}
          </Box>
        )}
        <Typography variant="body2" color="text.secondary" sx={{ px: 0.5 }}>
          {m.ledger_footnote()}
        </Typography>
        {marked ? (
          <Typography variant="body2" color="text.secondary" sx={{ px: 0.5 }}>
            {m.ledger_not_counted_footnote()}
          </Typography>
        ) : null}
        {ledger.months.some((month) => month.vacant) ? (
          <Typography variant="body2" color="text.secondary" sx={{ px: 0.5 }}>
            {m.vacant_month_footnote()}
          </Typography>
        ) : null}
      </Stack>
    </Page>
  )
}
