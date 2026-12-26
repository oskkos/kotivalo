// The statistics page (Design canvas: Tilasto; openspec: statistics): the
// selectors, the choice of months or years, the net result with its
// comparison, the income and costs by category, the two rates, the rent and
// charges of one flat over time, a note and the flats left out. Everything is
// computed from the months the server sent, here and on the server alike, so
// changing the view or the flat needs no request.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Page } from '#/components/Page'
import { PlusLine } from '#/components/PlusMark'
import { HolderChoice } from '#/features/year-summary/HolderChoice'
import {
  formatMoney,
  formatMoneyChange,
  formatMonthName,
  formatMonthRange,
  formatShare,
} from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { roles } from '#/theme/roles'
import { radii } from '#/theme/tokens'
import { INDEX } from './breakdown'
import { AllFiguresTable } from './AllFiguresTable'
import { FiguresTable, type TableCellData } from './FiguresTable'
import { FlatChoice } from './FlatChoice'
import {
  categoryName,
  IncomeCostsChart,
  IncomeCostsLegend,
} from './IncomeCostsChart'
import { barHeading, rangeLabel } from './labels'
import { NetResultChart } from './NetResultChart'
import { RentChargesChart } from './RentChargesChart'
import {
  categoriesIn,
  statisticsFigures,
  type Bar,
  type Figures,
  type Rate,
  type ViewMode,
} from './figures'
import { trendPeriods, type TrendPeriod } from './trend'
import type { LeftOutReason, StatisticsView } from './view'

const AddFlatLink = createLink(Button)

interface Props {
  view: StatisticsView
  /** The chosen flat's id, if it is one of the choices. */
  flat: string | undefined
  mode: ViewMode
  onPerson: (person: string | undefined) => void
  onFlat: (propertyId: string | undefined) => void
  onMode: (mode: ViewMode) => void
  bottomNav?: ReactNode
}

const cardSx = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.tile)}px`,
  p: 2,
  gap: 1,
} as const

/**
 * From `lg` the page body is a grid of two equal columns (openspec: layout, "The
 * statistics page on wide screens"); below it a column, as on a phone. The
 * parts are placed by column and keep their order in the page, so a screen
 * reader reads them as before; `dense` lets a part on the right fill the gap
 * beside a taller one on the left.
 */
const bodySx = {
  flex: 1,
  display: { xs: 'flex', lg: 'grid' },
  flexDirection: 'column',
  gridTemplateColumns: { lg: 'repeat(2, minmax(0, 1fr))' },
  gridAutoFlow: { lg: 'row dense' },
  alignItems: { lg: 'start' },
  gap: 1.5,
  px: 2.5,
  pt: 1,
  pb: 2,
} as const

/** The part's place in the grid; below `lg` it has none. */
const placed = {
  whole: { gridColumn: { lg: '1 / -1' } },
  left: { gridColumn: { lg: '1' } },
  right: { gridColumn: { lg: '2' } },
  /** The rent and charges, in the height of the two parts beside it. */
  leftTall: { gridColumn: { lg: '1' }, gridRow: { lg: 'span 2' } },
} as const

/**
 * The rows when there are figures: the choices, the two charts, the table, the
 * rates, the flats left out, the note. The fifth takes what the rent and
 * charges need beyond the rates; shared between both rows, as `auto` rows do,
 * it would leave a gap under the rates.
 */
const figuresRows = {
  gridTemplateRows: { lg: 'repeat(4, auto) minmax(auto, 1fr) auto' },
} as const

/** The selectors and the view choice side by side from `lg`. */
const choiceSx = { flex: { lg: '0 1 360px' }, minWidth: 0 } as const

/** "Lokakuu–joulukuu 2025", or "Helmikuusta 2026 alkaen" for the period that still holds. */
function periodLabel(period: TrendPeriod): string {
  if (period.to !== undefined) {
    return rangeLabel({ from: period.from, to: period.to })
  }
  // Every Finnish month ends in -kuu, so the message adds the case ending.
  const month = formatMonthName(period.from)
  return m.statistics_period_from({
    month: getLocale() === 'sv' ? month.toLocaleLowerCase('sv-FI') : month,
    year: period.from.slice(0, 4),
  })
}

/** The months all the bars cover, from the first bar's first to the last bar's last. */
function barsPeriod(figures: Figures): string {
  return rangeLabel({
    from: figures.bars[0].from,
    to: figures.bars[figures.bars.length - 1].to,
  })
}

/** Under a yearly chart: which years have only some of their months. */
function PartialYears(props: { bars: Bar[] }) {
  const lower = (text: string) =>
    getLocale() === 'en'
      ? text
      : text.charAt(0).toLocaleLowerCase('fi-FI') + text.slice(1)
  return props.bars
    .filter((bar) => bar.partial)
    .map((bar) => (
      <Typography
        key={bar.key}
        variant="caption"
        sx={{ color: 'text.secondary' }}
      >
        {`${bar.key}: ${m.statistics_net_partial({ months: lower(rangeLabel(bar)) })}`}
      </Typography>
    ))
}

function RateCard(props: {
  id: string
  title: string
  hint: string
  rate: Rate
  none: string
}) {
  return (
    <Stack
      component="section"
      aria-labelledby={props.id}
      sx={{ ...cardSx, flex: 1 }}
    >
      <Typography
        id={props.id}
        component="h3"
        sx={{ fontSize: 13, fontWeight: 800, color: 'text.secondary' }}
      >
        {props.title}
      </Typography>
      <Typography sx={{ fontSize: 28, fontWeight: 900 }}>
        {props.rate.kind === 'percent'
          ? formatShare(props.rate.percent * 100)
          : '–'}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {props.rate.kind === 'percent' ? props.hint : props.none}
      </Typography>
    </Stack>
  )
}

/**
 * *Kuukausittain* or *Vuosittain*, for every figure but the rent and charges,
 * and the one period those figures cover.
 */
function ViewChoice(props: {
  mode: ViewMode
  period: { from: string; to: string }
  onMode: (mode: ViewMode) => void
}) {
  return (
    <Stack sx={{ gap: 1 }}>
      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        aria-label={m.statistics_view_label()}
        aria-describedby="statistics-period"
        value={props.mode}
        onChange={(_event, value: ViewMode | null) => {
          if (value !== null) {
            props.onMode(value)
          }
        }}
      >
        <ToggleButton value="month">{m.statistics_view_month()}</ToggleButton>
        <ToggleButton value="year">{m.statistics_view_year()}</ToggleButton>
      </ToggleButtonGroup>
      <Typography
        id="statistics-period"
        data-testid="statistics-period"
        variant="body2"
        sx={{ color: 'text.secondary', textAlign: 'center' }}
      >
        {rangeLabel(props.period)}
      </Typography>
    </Stack>
  )
}

function NetResult(props: { figures: Figures; mode: ViewMode }) {
  const { figures, mode } = props
  const period = rangeLabel(figures.period)
  const rows = [...figures.bars].reverse().map((bar) => ({
    key: bar.key,
    heading: barHeading(bar, mode),
    cells: [
      formatMoney(bar.income),
      formatMoney(bar.costs),
      formatMoney(bar.net),
    ],
  }))
  const { comparison } = figures
  return (
    <Stack component="section" aria-labelledby="statistics-net" sx={cardSx}>
      <Typography
        id="statistics-net"
        component="h2"
        sx={{ fontSize: 17, fontWeight: 900 }}
      >
        {m.statistics_net_title()}
      </Typography>
      <Typography
        data-testid="net-sum"
        sx={{ fontSize: 32, fontWeight: 900, letterSpacing: '-0.02em' }}
      >
        {formatMoney(figures.net)}
      </Typography>
      {comparison.kind === 'none' ? null : (
        <Typography
          data-testid="net-comparison"
          variant="body2"
          sx={{ color: 'text.secondary' }}
        >
          {comparison.kind === 'difference'
            ? m.statistics_comparison({
                difference: formatMoneyChange(comparison.cents),
                period: rangeLabel(comparison.against),
              })
            : m.statistics_comparison_missing()}
        </Typography>
      )}
      <NetResultChart
        bars={figures.bars}
        label={
          mode === 'month'
            ? m.statistics_net_chart_months({ period })
            : m.statistics_net_chart_years({ period: barsPeriod(figures) })
        }
      />
      <PartialYears bars={figures.bars} />
      <FiguresTable
        hideFrom="lg"
        caption={m.statistics_net_table_caption()}
        headings={[
          mode === 'month'
            ? m.statistics_column_month()
            : m.statistics_column_year(),
          m.statistics_income(),
          m.statistics_costs(),
          m.statistics_net_title(),
        ]}
        rows={rows}
      />
    </Stack>
  )
}

function IncomeAndCosts(props: { figures: Figures; mode: ViewMode }) {
  const { figures, mode } = props
  const period = rangeLabel(figures.period)
  const categories = categoriesIn(figures.bars)
  return (
    <Stack
      component="section"
      aria-labelledby="statistics-breakdown"
      sx={cardSx}
    >
      <Typography
        id="statistics-breakdown"
        component="h2"
        sx={{ fontSize: 17, fontWeight: 900 }}
      >
        {m.statistics_breakdown_title()}
      </Typography>
      <IncomeCostsChart
        bars={figures.bars}
        label={
          mode === 'month'
            ? m.statistics_breakdown_chart_months({ period })
            : m.statistics_breakdown_chart_years({
                period: barsPeriod(figures),
              })
        }
      />
      <PartialYears bars={figures.bars} />
      <IncomeCostsLegend categories={categories} amounts={figures.amounts} />
      <FiguresTable
        hideFrom="lg"
        caption={m.statistics_breakdown_table_caption()}
        headings={[
          mode === 'month'
            ? m.statistics_column_month()
            : m.statistics_column_year(),
          ...categories.map(categoryName),
        ]}
        rows={[...figures.bars].reverse().map((bar) => ({
          key: bar.key,
          heading: barHeading(bar, mode),
          cells: categories.map((key) => formatMoney(bar.amounts[INDEX[key]])),
        }))}
      />
    </Stack>
  )
}

/** An amount of the rent and charges table, a one-off one marked. */
function amountCell(cents: number | undefined, oneOff?: true): TableCellData {
  if (cents === undefined) {
    return m.statistics_no_amount()
  }
  return oneOff
    ? { text: formatMoney(cents), note: m.month_exception_title() }
    : formatMoney(cents)
}

function Trend(props: { flat: StatisticsView['flats'][number] | undefined }) {
  const trend = props.flat?.trend
  const heading = (
    <Typography
      id="statistics-trend"
      component="h2"
      sx={{ fontSize: 17, fontWeight: 900 }}
    >
      {m.statistics_trend_title()}
    </Typography>
  )
  if (props.flat === undefined) {
    return (
      <Stack component="section" aria-labelledby="statistics-trend" sx={cardSx}>
        {heading}
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {m.statistics_choose_flat()}
        </Typography>
      </Stack>
    )
  }
  if (trend === null || trend === undefined) {
    return (
      <Stack component="section" aria-labelledby="statistics-trend" sx={cardSx}>
        {heading}
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {m.statistics_trend_none()}
        </Typography>
      </Stack>
    )
  }
  const now = (
    title: string,
    value: typeof trend.rent,
    testId: string,
  ): ReactNode => (
    <Stack sx={{ flex: 1 }} data-testid={testId}>
      <Typography
        component="span"
        sx={{ fontSize: 12, fontWeight: 800, color: 'text.secondary' }}
      >
        {title}
      </Typography>
      <Typography component="span" sx={{ fontSize: 20, fontWeight: 900 }}>
        {value === undefined ? '–' : formatMoney(value.cents)}
      </Typography>
      {value?.usual !== undefined && (
        <Typography
          component="span"
          variant="caption"
          sx={{ color: 'text.secondary' }}
        >
          {m.month_exception_detail({ amount: formatMoney(value.usual) })}
        </Typography>
      )}
      {value?.change !== undefined && (
        <Typography
          component="span"
          variant="caption"
          sx={{ color: 'text.secondary' }}
        >
          {m.statistics_change_year({
            change: formatMoneyChange(value.change),
          })}
        </Typography>
      )}
    </Stack>
  )
  const rows = trendPeriods(trend).map((period) => ({
    key: period.from,
    heading: periodLabel(period),
    cells: [
      amountCell(period.rent, period.rentOneOff),
      amountCell(period.charges, period.chargesOneOff),
    ],
  }))
  return (
    <Stack component="section" aria-labelledby="statistics-trend" sx={cardSx}>
      {heading}
      <Stack direction="row" sx={{ gap: 2 }}>
        {now(m.statistics_rent_now(), trend.rent, 'rent-now')}
        {now(m.statistics_charges_now(), trend.charges, 'charges-now')}
      </Stack>
      <RentChargesChart
        trend={trend}
        label={m.statistics_trend_chart({
          period: formatMonthRange(trend.from, trend.to),
        })}
        names={{
          rent: m.statistics_column_rent(),
          charges: m.statistics_column_charges(),
        }}
      />
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {m.statistics_whole_flat_note()}
      </Typography>
      <FiguresTable
        caption={m.statistics_trend_table_caption()}
        headings={[
          m.statistics_column_period(),
          m.statistics_column_rent(),
          m.statistics_column_charges(),
        ]}
        rows={rows}
      />
    </Stack>
  )
}

const reasonText = (reason: LeftOutReason): string => {
  switch (reason) {
    case 'no_plus':
      return m.statistics_left_out_no_plus()
    case 'no_share':
      return m.statistics_left_out_no_share()
    case 'nothing_recorded':
      return m.statistics_left_out_nothing()
  }
}

function Introduction() {
  return (
    <Stack
      component="section"
      aria-labelledby="statistics-intro"
      sx={{ ...cardSx, bgcolor: 'tint.yellow' }}
    >
      <Typography
        id="statistics-intro"
        component="h2"
        sx={{ fontSize: 19, fontWeight: 900 }}
      >
        {m.statistics_intro_title()}
      </Typography>
      <Typography variant="body2">{m.statistics_intro_text()}</Typography>
      <PlusLine variant="body2" color="text.primary">
        {m.statistics_intro_plus()}
      </PlusLine>
    </Stack>
  )
}

export function StatisticsPage(props: Props) {
  const { view, mode } = props
  const choices = view.flats
  const chosen = choices.find((flat) => flat.propertyId === props.flat)
  const shown = chosen === undefined ? choices : [chosen]
  const figures = statisticsFigures(
    shown.map((flat) => flat.statistics),
    mode,
    view.today,
  )
  const introduction =
    view.covered === 0 && !(view.hasPlus && view.accessible === 0)
  const noFlats = view.accessible === 0 && view.hasPlus
  const hasChoices =
    view.people.length > 0 ||
    view.holder.kind !== 'own' ||
    choices.length > 1 ||
    (figures !== null && choices.length > 0)

  let body: ReactNode
  if (introduction) {
    body = (
      <Box sx={placed.whole}>
        <Introduction />
      </Box>
    )
  } else if (noFlats) {
    body = (
      <Stack sx={{ ...cardSx, ...placed.whole }}>
        <Typography variant="body2">{m.statistics_add_flat_text()}</Typography>
        <AddFlatLink to="/properties/new" color="accent">
          {m.statistics_add_flat()}
        </AddFlatLink>
      </Stack>
    )
  } else {
    body = (
      <>
        {hasChoices ? (
          <Box
            sx={{
              ...placed.whole,
              display: 'flex',
              flexDirection: { xs: 'column', lg: 'row' },
              flexWrap: { lg: 'wrap' },
              alignItems: { lg: 'flex-start' },
              gap: 1.5,
            }}
          >
            {view.people.length > 0 || view.holder.kind !== 'own' ? (
              <Box sx={choiceSx}>
                <HolderChoice
                  holder={view.holder}
                  people={view.people}
                  counts={view.counts}
                  onChoose={props.onPerson}
                />
              </Box>
            ) : null}
            {choices.length > 1 ? (
              <Box sx={choiceSx}>
                <FlatChoice
                  flats={choices}
                  chosen={chosen?.propertyId}
                  onChoose={props.onFlat}
                />
              </Box>
            ) : null}
            {figures !== null && choices.length > 0 ? (
              <Box sx={choiceSx}>
                <ViewChoice
                  mode={mode}
                  period={figures.period}
                  onMode={props.onMode}
                />
              </Box>
            ) : null}
          </Box>
        ) : null}
        {choices.length === 0 ? (
          <Typography variant="body2" data-testid="no-share" sx={placed.whole}>
            {m.statistics_no_share()}
          </Typography>
        ) : figures === null ? (
          <Stack
            component="section"
            sx={{ ...cardSx, ...placed.whole }}
            data-testid="no-figures"
          >
            <Typography component="h2" sx={{ fontSize: 17, fontWeight: 900 }}>
              {m.statistics_empty_title()}
            </Typography>
            <Typography variant="body2">{m.statistics_empty_text()}</Typography>
          </Stack>
        ) : (
          <>
            <Box sx={placed.left}>
              <NetResult figures={figures} mode={mode} />
            </Box>
            <Box sx={placed.right}>
              <IncomeAndCosts figures={figures} mode={mode} />
            </Box>
            <AllFiguresTable figures={figures} mode={mode} />
            <Stack direction="row" sx={{ ...placed.right, gap: 1.5 }}>
              <RateCard
                id="statistics-occupancy"
                title={m.statistics_occupancy_title()}
                hint={m.statistics_occupancy_hint()}
                rate={figures.occupancy}
                none={m.statistics_occupancy_none()}
              />
              <RateCard
                id="statistics-costs-share"
                title={m.statistics_costs_share_title()}
                hint={m.statistics_costs_share_hint()}
                rate={figures.costsShare}
                none={m.statistics_costs_share_none()}
              />
            </Stack>
          </>
        )}
        {choices.length > 0 ? (
          <Box sx={placed.leftTall}>
            <Trend flat={shown.length === 1 ? shown[0] : undefined} />
          </Box>
        ) : null}
        {choices.length > 0 ? (
          <Typography
            variant="caption"
            sx={{ ...placed.whole, color: 'text.secondary' }}
            data-testid="statistics-note"
          >
            {m.statistics_note()}
          </Typography>
        ) : null}
        {view.leftOut.length > 0 ? (
          <Stack
            component="section"
            aria-labelledby="statistics-left-out"
            sx={{ ...cardSx, ...placed.right }}
          >
            <Typography
              id="statistics-left-out"
              component="h2"
              sx={{ fontSize: 15, fontWeight: 900 }}
            >
              {m.statistics_left_out_title()}
            </Typography>
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
              {view.leftOut.map((flat) => (
                <Box
                  component="li"
                  key={`${flat.propertyId}-${flat.reason}`}
                  sx={{ py: 0.5 }}
                >
                  <Typography sx={{ fontWeight: 900 }}>
                    {flat.streetAddress}
                  </Typography>
                  {flat.reason === 'no_plus' ? (
                    <PlusLine variant="body2">
                      {reasonText(flat.reason)}
                    </PlusLine>
                  ) : (
                    <Typography
                      variant="body2"
                      sx={{ color: 'text.secondary' }}
                    >
                      {reasonText(flat.reason)}
                    </Typography>
                  )}
                </Box>
              ))}
            </Box>
          </Stack>
        ) : null}
      </>
    )
  }

  return (
    <Page width="wide">
      <Box component="header" sx={{ px: 2.5, pt: 2.5, pb: 0.5 }}>
        <Typography
          variant="h3"
          component="h1"
          sx={{ fontSize: 22, letterSpacing: '-0.02em' }}
        >
          {m.statistics_title()}
        </Typography>
      </Box>
      <Box
        component="main"
        sx={figures === null ? bodySx : { ...bodySx, ...figuresRows }}
      >
        {body}
      </Box>
      {props.bottomNav}
    </Page>
  )
}
