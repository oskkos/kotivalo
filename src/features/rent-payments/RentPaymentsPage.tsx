// A flat's rent payments by year (Design canvas: Vuokranmaksut; openspec:
// rent-payments, "The rent payments page"): the rent received in the year by
// payment date, the months with their statuses, newest first, and a warning
// for the months not fully paid. From 1200 px the months are a table, with the
// year's figures and the chosen month beside it ("The rent payments as a table
// on wide screens").
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { DetailsPanel } from '#/components/DetailsPanel'
import { YearChoice } from '#/components/YearChoice'
import { monthOf } from '#/features/recurring-amounts/periods'
import type { TenancyWithPeriods } from '#/features/properties/property-data.server'
import type { Tenancy } from '#/features/tenancies/tenancy.repository.server'
import {
  formatDayMonth,
  formatMoney,
  formatMonth,
  formatMonthName,
} from '#/lib/format'
import Button from '@mui/material/Button'
import { tenantLabels } from '#/lib/tenant-names'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { shortStatus } from './labels'
import { MarkYearPaidDialog } from './MarkYearPaidDialog'
import type { RentPayment } from './rent-payment.repository.server'
import { RentTable, type ChosenMonth } from './RentTable'
import {
  MAX_MONTHS_TO_MARK,
  monthsNotFullyPaid,
  monthsToMark,
  rentMonth,
  rentMonths,
  tenancyMonths,
  type RentMonth,
} from './status'
import { StatusChip } from './StatusChip'
import { FlatPageHeader } from '#/components/FlatPageHeader'
import { Page } from '#/components/Page'

export interface RentPaymentsPageView {
  today: string
  /** The user may record on the flat. */
  canRecord: boolean
  /** Newest first, each with its periods. */
  tenancies: TenancyWithPeriods[]
  payments: RentPayment[]
}

interface Props {
  view: RentPaymentsPageView
  propertyId: string
  address: string
  /** The year shown; the current year when not chosen. */
  year: number | undefined
  onBack: () => void
  onYear: (year: number) => void
  onMonth: (chosen: ChosenMonth) => void
  /** The month open beside the table, or alone below 1200 px. */
  selected?: ChosenMonth & {
    /** The month's details, given the tenancy's name on this page. */
    details: (tenantName: string) => ReactNode
  }
  /** The flat's data changed: read it again. */
  onChanged: () => Promise<void>
}

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
} as const

const RowLink = createLink(Link)

function Icon(props: { path: string; size?: number }) {
  const size = props.size ?? 24
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={props.path} />
    </svg>
  )
}

const NEXT = 'M9 5 L16 12 L9 19'
const ALERT = 'M12 3 L22 20 H2 Z M12 10 V14 M12 17 V17.01'

/**
 * The years to choose from: those in which a tenancy ran or rent was paid
 * (rent paid in advance can fall before the tenancy), newest first.
 */
export function rentYears(
  tenancies: readonly Tenancy[],
  payments: readonly Pick<RentPayment, 'paidOn'>[],
  today: string,
) {
  const current = Number(today.slice(0, 4))
  const paidIn = new Set(payments.map((p) => Number(p.paidOn.slice(0, 4))))
  const first = Math.min(
    current,
    ...tenancies.map((t) => Number(t.validFrom.slice(0, 4))),
    ...paidIn,
  )
  const years: number[] = []
  for (let year = current; year >= first; year--) {
    const to = year === current ? monthOf(today) : `${String(year)}-12`
    if (
      paidIn.has(year) ||
      tenancies.some((t) => tenancyMonths(t, `${String(year)}-01`, to).length)
    ) {
      years.push(year)
    }
  }
  return years
}

/** The line under a row's month. */
function rowDetail(row: RentMonth): string {
  const { status } = row
  switch (status.kind) {
    case 'paid':
      return m.rent_row_paid({
        amount: formatMoney(row.paid),
        date: formatDayMonth(status.on),
      })
    case 'partly_paid':
      return m.rent_row_partly_paid({
        paid: formatMoney(row.paid),
        expected: formatMoney(row.expected ?? 0),
        missing: formatMoney(status.missing),
      })
    case 'late':
      return m.rent_row_late({ date: formatDayMonth(row.dueDate) })
    case 'due':
      return m.rent_row_due({ amount: formatMoney(row.expected ?? 0) })
    case 'nothing_to_pay':
      return m.rent_row_nothing_to_pay({ amount: formatMoney(0) })
    case 'rent_not_set':
      return m.rent_row_rent_not_set()
  }
}

/** "Lokakuu 2026, marraskuu 2026" style list of months. */
export function monthList(rows: readonly RentMonth[]): string {
  return [...rows]
    .reverse()
    .map((row) =>
      formatMonth(Number(row.month.slice(0, 4)), Number(row.month.slice(5, 7))),
    )
    .join(', ')
}

export function RentPaymentsPage(props: Props) {
  const { view } = props
  const [marking, setMarking] = useState(false)
  const { selected } = props
  const currentYear = Number(view.today.slice(0, 4))
  // A year ahead has only the month that is open, so closing it returns here.
  const asked = props.year ?? currentYear
  const year = props.selected ? asked : Math.min(asked, currentYear)
  const past = rentYears(view.tenancies, view.payments, view.today)
  // A month still ahead can be open by its address: it has its year and row.
  const years = selected && !past.includes(year) ? [year, ...past] : past
  const data = {
    tenancies: view.tenancies,
    payments: view.payments,
    today: view.today,
  }
  const listed = rentMonths({
    ...data,
    from: `${String(year)}-01`,
    to: year >= currentYear ? monthOf(view.today) : `${String(year)}-12`,
  })
  const ahead =
    selected && selected.month > monthOf(view.today)
      ? view.tenancies.find((tenancy) => tenancy.id === selected.tenancyId)
      : undefined
  const rows =
    selected && ahead
      ? [rentMonth(ahead, selected.month, data), ...listed]
      : listed
  const received = view.payments
    .filter((p) => p.paidOn.startsWith(`${String(year)}-`))
    .reduce((sum, p) => sum + p.amount, 0)
  const unpaid = monthsNotFullyPaid(data).filter((row) =>
    row.month.startsWith(`${String(year)}-`),
  )
  const toMark = monthsToMark({ ...data, year })
  const showTenant = new Set(rows.map((row) => row.tenancy.id)).size > 1
  const labels = tenantLabels([
    ...new Map(rows.map((row) => [row.tenancy.id, row.tenancy])).values(),
  ])

  // A month's payments take the list's place below `lg`.
  const listOnly = {
    display: { xs: selected ? 'none' : 'flex', lg: 'flex' },
    flexDirection: 'column',
    gap: 1.5,
    minWidth: 0,
  } as const
  const yearChoice =
    years.length === 0 ? null : (
      <YearChoice
        label={m.rent_payments_year()}
        years={years}
        year={year}
        onYear={props.onYear}
      />
    )

  return (
    <Page width="wide">
      <Box sx={{ display: { xs: selected ? 'none' : 'block', lg: 'block' } }}>
        <FlatPageHeader
          title={m.rent_payments_title()}
          line={props.address}
          backLabel={m.amounts_back()}
          onBack={props.onBack}
          wideActions={yearChoice}
        />
      </Box>
      <Box
        component="main"
        sx={{
          flex: 1,
          display: { xs: 'flex', lg: 'grid' },
          flexDirection: 'column',
          gridTemplateColumns: {
            lg: 'minmax(0, 1fr) 320px',
            xl: 'minmax(0, 1fr) 420px',
          },
          columnGap: 2.5,
          rowGap: 1.5,
          px: { xs: selected ? 0 : 2.5, lg: 2.5 },
          pt: { xs: selected ? 0 : 1.25, lg: 1.25 },
          pb: { xs: selected ? 0 : 3, lg: 3 },
        }}
      >
        {years.length === 0 ? (
          <Typography
            sx={{
              ...card,
              px: 2.5,
              py: 3,
              textAlign: 'center',
              fontWeight: 800,
              gridColumn: '1 / -1',
            }}
          >
            {m.rent_payments_empty()}
          </Typography>
        ) : (
          <>
            {/* As tall as the table, so what is in it stays in view beside a
                long one. Below `lg` neither box is there. */}
            <Box
              sx={{
                display: { xs: 'contents', lg: 'block' },
                gridColumn: 2,
                gridRow: 1,
                minWidth: 0,
              }}
            >
              {/* Its own for each month, so that another month opens from its
                  top and not where this one was scrolled to. */}
              <Box
                key={
                  selected ? `${selected.tenancyId}-${selected.month}` : 'none'
                }
                sx={{
                  display: { xs: 'contents', lg: 'flex' },
                  flexDirection: 'column',
                  gap: 1.5,
                  position: { lg: 'sticky' },
                  top: { lg: 16 },
                  // No taller than the window, or a long month would have no
                  // room to stay in view.
                  maxHeight: { lg: 'calc(100dvh - 32px)' },
                  overflowY: { lg: 'auto' },
                }}
              >
                {/* The chosen month above the year's figures, so recording a
                    payment needs no scrolling on a laptop. The box is as tall
                    as the panel, which then never slides over the figures. */}
                {selected ? (
                  <Box
                    sx={{
                      flex: { xs: 1, lg: 'none' },
                      display: 'flex',
                      flexDirection: 'column',
                      minWidth: 0,
                    }}
                  >
                    <DetailsPanel>
                      {selected.details(labels[selected.tenancyId])}
                    </DetailsPanel>
                  </Box>
                ) : null}
                <Stack sx={listOnly}>
                  <Box sx={{ display: { lg: 'none' } }}>{yearChoice}</Box>
                  <Stack
                    component="section"
                    aria-labelledby="received-title"
                    sx={{ ...card, px: 2, py: 1.75, gap: 0.5 }}
                  >
                    <Typography
                      id="received-title"
                      component="h2"
                      variant="body2"
                      sx={{ fontWeight: 800, color: 'text.secondary' }}
                    >
                      {m.rent_payments_received({ year: String(year) })}
                    </Typography>
                    <Typography sx={{ fontSize: 26, fontWeight: 900 }}>
                      {formatMoney(received)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {m.rent_payments_received_note()}
                    </Typography>
                  </Stack>
                  {unpaid.length > 0 ? (
                    <Stack
                      role="note"
                      direction="row"
                      sx={{
                        gap: 1.25,
                        alignItems: 'flex-start',
                        bgcolor: roles.tint.yellow,
                        borderRadius: `${String(radii.tile)}px`,
                        px: 1.75,
                        py: 1.5,
                      }}
                    >
                      <Box sx={{ display: 'flex', flexShrink: 0, mt: 0.25 }}>
                        <Icon path={ALERT} size={20} />
                      </Box>
                      <Typography sx={{ fontSize: 13, fontWeight: 800 }}>
                        {m.rent_payments_unpaid({
                          count: unpaid.length,
                          months: monthList(unpaid),
                        })}
                      </Typography>
                    </Stack>
                  ) : null}
                  {view.canRecord && toMark.length >= 2 ? (
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setMarking(true)
                      }}
                      sx={{ alignSelf: 'flex-start', minHeight: 44 }}
                    >
                      {m.rent_payments_mark_year({ year: String(year) })}
                    </Button>
                  ) : null}
                </Stack>
              </Box>
            </Box>
            {rows.length > 0 ? (
              <Stack
                sx={{
                  ...listOnly,
                  gridColumn: 1,
                  gridRow: 1,
                  alignSelf: { lg: 'start' },
                }}
              >
                <RentTable
                  propertyId={props.propertyId}
                  year={year}
                  rows={rows}
                  payments={view.payments}
                  showTenant={showTenant}
                  labels={labels}
                  selected={selected}
                  onMonth={props.onMonth}
                />
                <Box
                  component="ul"
                  aria-label={m.rent_payments_months()}
                  sx={{
                    ...card,
                    m: 0,
                    p: 0,
                    listStyle: 'none',
                    overflow: 'hidden',
                    display: { lg: 'none' },
                  }}
                >
                  {rows.map((row, i) => (
                    <Box
                      key={`${row.month}-${row.tenancy.id}`}
                      component="li"
                      sx={{
                        borderTop:
                          i === 0 ? 'none' : `1px solid ${roles.line.divider}`,
                      }}
                    >
                      <RowLink
                        to="/properties/$propertyId/rent/$tenancyId/$month"
                        params={{
                          propertyId: props.propertyId,
                          tenancyId: row.tenancy.id,
                          month: row.month,
                        }}
                        search={{ year }}
                        underline="none"
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1.5,
                          minHeight: 60,
                          pl: 2,
                          pr: 1.5,
                          py: 0.75,
                          color: 'text.primary',
                        }}
                      >
                        <Stack sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontSize: 15, fontWeight: 900 }}>
                            {formatMonthName(row.month)}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {showTenant
                              ? `${labels[row.tenancy.id]} · ${rowDetail(row)}`
                              : rowDetail(row)}
                          </Typography>
                        </Stack>
                        <StatusChip
                          status={row.status}
                          text={shortStatus(row)}
                        />
                        <Icon path={NEXT} size={18} />
                      </RowLink>
                    </Box>
                  ))}
                </Box>
              </Stack>
            ) : null}
          </>
        )}
      </Box>
      {marking ? (
        <MarkYearPaidDialog
          propertyId={props.propertyId}
          year={year}
          rows={toMark.slice(0, MAX_MONTHS_TO_MARK)}
          onClose={() => {
            setMarking(false)
          }}
          onDone={async () => {
            setMarking(false)
            await props.onChanged()
          }}
          onChanged={props.onChanged}
        />
      ) : null}
    </Page>
  )
}
