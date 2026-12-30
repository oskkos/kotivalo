// What a tenancy's lease says about rent increases, below the rent card on the
// Tenancy page (openspec: rent-increases, "The rent increase card on the
// tenancy page"). Presentational: the route supplies the link to the form for
// those who may record.
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import type { IsoDate } from '#/lib/dates'
import {
  formatDate,
  formatDayMonth,
  formatMoney,
  formatMonth,
  formatShare,
} from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { nextReviewDate } from './next-review'
import type { RentIncreaseTerms } from './terms'

interface Props {
  tenancy: { validTo: IsoDate | null }
  terms: RentIncreaseTerms | null
  /** The tenancy's rent periods. */
  rents: readonly { validFrom: IsoDate }[]
  today: IsoDate
  /** Those who may record: the link to the form. */
  action?: ReactNode
}

/** A month inside a line, e.g. "joulukuu 2023": English keeps its capital. */
function monthInLine(month: IsoDate): string {
  const text = formatMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)))
  return getLocale() === 'en' ? text : text.toLocaleLowerCase()
}

function methodRows(terms: RentIncreaseTerms): [string, string][] {
  if (terms.method === 'percentage') {
    return [
      [
        m.rent_increase_method(),
        m.rent_increase_percentage_value({
          percentage: formatShare(terms.percentage ?? 0),
        }),
      ],
    ]
  }
  if (terms.method === 'other') {
    return [[m.rent_increase_method(), m.rent_increase_method_other()]]
  }
  const rows: [string, string][] = [
    [m.rent_increase_method(), m.rent_increase_series()],
  ]
  if (terms.referenceMonth !== null) {
    rows.push([
      m.rent_increase_reference_month(),
      monthInLine(terms.referenceMonth),
    ])
  }
  if (terms.referenceFigure !== null) {
    rows.push([m.rent_increase_point_figure(), String(terms.referenceFigure)])
  }
  if (terms.referenceRent !== null) {
    rows.push([
      m.rent_increase_reference_rent(),
      formatMoney(terms.referenceRent),
    ])
  }
  return rows
}

export function RentIncreaseCard(props: Props) {
  const { terms, today } = props
  const rows: [string, string][] = []
  if (terms !== null) {
    const month = String(terms.reviewMonth).padStart(2, '0')
    rows.push([
      m.rent_increase_review(),
      m.rent_increase_yearly({
        date: formatDayMonth(`${today.slice(0, 4)}-${month}-01`),
      }),
    ])
    if (terms.firstYear > Number(today.slice(0, 4))) {
      rows.push([m.rent_increase_first_year(), String(terms.firstYear)])
    }
    rows.push(...methodRows(terms))
    const next = nextReviewDate(
      terms,
      props.tenancy,
      props.rents.map((rent) => rent.validFrom),
      today,
    )
    if (next !== undefined) {
      rows.push([m.rent_increase_next(), formatDate(next)])
    }
  }
  return (
    <Stack
      component="section"
      aria-labelledby="rent-increase-title"
      sx={{
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        gap: 0.75,
        px: 2,
        py: 1.75,
      }}
    >
      <Typography
        id="rent-increase-title"
        component="h2"
        sx={{ fontSize: 15, fontWeight: 900 }}
      >
        {m.rent_increase_title()}
      </Typography>
      {terms === null ? (
        <Typography variant="body2" color="text.secondary">
          {m.rent_increase_empty()}
        </Typography>
      ) : (
        <Box component="dl" sx={{ m: 0 }}>
          {rows.map(([label, value], i) => (
            <Stack
              key={label}
              direction="row"
              sx={{
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 1.5,
                minHeight: 40,
                borderTop: i === 0 ? 'none' : `1px solid ${roles.line.divider}`,
              }}
            >
              <Typography
                component="dt"
                variant="body2"
                sx={{ fontWeight: 800, color: 'text.secondary' }}
              >
                {label}
              </Typography>
              <Typography
                component="dd"
                sx={{ m: 0, fontSize: 14, fontWeight: 900, textAlign: 'right' }}
              >
                {value}
              </Typography>
            </Stack>
          ))}
        </Box>
      )}
      {terms?.method === 'other' ? (
        <Typography variant="body2" color="text.secondary">
          {m.rent_increase_other_note()}
        </Typography>
      ) : null}
      {props.action}
    </Stack>
  )
}
