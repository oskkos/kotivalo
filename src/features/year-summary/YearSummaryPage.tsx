// The year summary (Design canvas: VerotAsunnot, VerotEiOsuutta; openspec:
// year-summary, "The year summary page"): one year at a time, a card per flat
// with row 2.1, rows 2.2–2.5 summed and the checks as chips, all for the
// user's own share. The figures are computed on the server; nothing here is
// stored.
import { personName } from '#/lib/person-name'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import { cardGridColumns } from '#/components/card-grid'
import { sortByStreetAddress } from '#/features/properties/property'
import {
  formatDayMonth,
  formatEuros,
  formatList,
  formatMoney,
  formatMonthName,
  formatShare,
  INTL_LOCALES,
} from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { getLocale } from '#/paraglide/runtime.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { layout } from '#/theme/theme'
import { FlatsTable } from './FlatsTable'
import { HolderChoice } from './HolderChoice'
import {
  CAPITAL_INCOME_LIMIT_CENTS,
  CAPITAL_INCOME_RATE_BASIS_POINTS,
  UPPER_RATE_BASIS_POINTS,
  yearEstimate,
  type YearEstimate,
} from './estimate'
import { personParam } from './holder'
import { OriginalLabel } from './OriginalLabel'
import { PdfButton } from './PdfButton'
import { estimateTitleOriginal } from './row-text'
import {
  showsTaxReturnReminders,
  TaxReturnReminders,
} from './TaxReturnReminders'
import type { Check } from './summary'
import type { FlatCard, YearSummaryView } from './view'
import { Page } from '#/components/Page'

interface Props {
  view: YearSummaryView
  onYear: (year: number) => void
  /** Chooses whose figures to show; undefined is the own share. */
  onPerson: (person: string | undefined) => void
  /** Opens a flat's form 7H page for the year and the person shown. */
  onFlat: (propertyId: string) => void
  bottomNav: React.ReactNode
}

function Chevron(props: { back?: boolean }) {
  return (
    <svg
      width={22}
      height={22}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={props.back ? 'M15 5 L8 12 L15 19' : 'M9 5 L16 12 L9 19'} />
    </svg>
  )
}

/** "Tammikuu–marraskuu" for the current year; nothing for a past year. */
export function monthsSoFar(year: number, today: string): string | null {
  const current = today.slice(0, 7)
  if (Number(today.slice(0, 4)) !== year) {
    return null
  }
  const from = formatMonthName(`${String(year)}-01`)
  if (current.endsWith('-01')) {
    return from
  }
  const to = formatMonthName(current)
  return m.year_summary_months_so_far({
    from,
    to:
      getLocale() === 'en'
        ? to
        : to.toLocaleLowerCase(INTL_LOCALES[getLocale()]),
  })
}

/** The card's housing company line; none when neither detail is given (the chip says so). */
function companyLine(card: FlatCard): string | null {
  const { housingCompanyName: name, businessId } = card
  if (name && businessId) {
    return m.year_summary_company({ name, businessId })
  }
  if (name) {
    return m.year_summary_company_no_business_id({ name })
  }
  if (businessId) {
    return m.year_summary_company_no_name({ businessId })
  }
  return null
}

/** A check as a chip's text. */
export function chipText(check: Check): string {
  switch (check.kind) {
    case 'unpaid':
      return m.year_summary_chip_unpaid({ count: check.months.length })
    case 'partly_paid':
      return m.year_summary_chip_partly_paid({ count: check.months.length })
    case 'vacant':
      return m.year_summary_chip_vacant({ count: check.months.length })
    case 'details_missing':
      return m.year_summary_chip_details_missing()
    case 'treatment_not_set':
      return m.year_summary_chip_treatment_not_set()
    case 'share_changed':
      return m.year_summary_chip_share_changed({
        date: formatDayMonth(check.on),
      })
    case 'improvement_before_letting':
      return m.year_summary_chip_improvement_before_letting()
  }
}

function CheckChip({ check }: { check: Check }) {
  // Missing details are a gap to fill in, not a figure to look at.
  const dashed = check.kind === 'details_missing'
  return (
    <Box
      component="li"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.5,
        borderRadius: `${String(radii.pill)}px`,
        px: 1.25,
        py: dashed ? 0.25 : 0.375,
        fontSize: 12,
        fontWeight: 800,
        ...(dashed
          ? { border: `1.5px dashed ${roles.line.dashed}` }
          : { bgcolor: roles.hero.main, color: roles.hero.contrastText }),
      }}
    >
      {dashed ? null : (
        <svg
          width={12}
          height={12}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M12 7 V13 M12 17 V17.01" />
        </svg>
      )}
      {chipText(check)}
    </Box>
  )
}

function CheckChips({ checks }: { checks: readonly Check[] }) {
  return checks.length === 0 ? null : (
    <Box
      component="ul"
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 0.75,
        m: 0,
        p: 0,
        listStyle: 'none',
      }}
    >
      {checks.map((check) => (
        <CheckChip
          key={`${check.kind}-${'on' in check ? check.on : ''}`}
          check={check}
        />
      ))}
    </Box>
  )
}

function Figure(props: { label: string; amount: number }) {
  return (
    <Stack
      sx={{
        bgcolor: 'background.default',
        borderRadius: '12px',
        px: 1.5,
        py: 1,
      }}
    >
      <Typography
        component="span"
        sx={{ fontSize: 12, fontWeight: 800, color: 'text.secondary' }}
      >
        {props.label}
      </Typography>
      <Typography component="span" sx={{ fontSize: 16, fontWeight: 900 }}>
        {formatMoney(props.amount)}
      </Typography>
    </Stack>
  )
}

/** A line of the estimate card: a label and its amount. */
function EstimateLine(props: {
  label: string
  cents: number
  strong?: boolean
}) {
  return (
    <Stack
      direction="row"
      sx={{ justifyContent: 'space-between', gap: 1, alignItems: 'baseline' }}
    >
      <Typography
        component="span"
        sx={{ fontSize: props.strong ? 14 : 13, fontWeight: 800 }}
      >
        {props.label}
      </Typography>
      <Typography
        component="span"
        sx={{ fontSize: props.strong ? 18 : 14, fontWeight: 900 }}
      >
        {formatMoney(props.cents)}
      </Typography>
    </Stack>
  )
}

/** The box under the card's lines: the tax estimate, the loss or why none. */
function EstimateBox(props: { estimate: YearEstimate }) {
  const { estimate } = props
  const note = (title: string, text: string) => (
    <Stack
      role="note"
      sx={{
        bgcolor: roles.tint.lavender,
        borderRadius: `${String(radii.tile)}px`,
        px: 1.75,
        py: 1.5,
        gap: 0.25,
      }}
    >
      <Typography component="span" sx={{ fontSize: 13, fontWeight: 900 }}>
        {title}
      </Typography>
      <Typography
        component="span"
        sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.35 }}
      >
        {text}
      </Typography>
    </Stack>
  )
  switch (estimate.kind) {
    case 'loss':
      return note(
        m.year_summary_estimate_loss_title(),
        m.year_summary_estimate_loss_text(),
      )
    case 'person':
      return note(
        m.year_summary_estimate_none_title(),
        m.year_summary_estimate_none_person(),
      )
    case 'whole':
      return note(
        m.year_summary_estimate_none_title(),
        m.year_summary_estimate_none_whole(),
      )
    case 'own':
      return (
        <Stack
          sx={{
            bgcolor: roles.tint.yellow,
            borderRadius: `${String(radii.tile)}px`,
            px: 1.75,
            py: 1.5,
            gap: 0.5,
          }}
        >
          <Typography component="span" sx={{ fontSize: 13, fontWeight: 900 }}>
            <OriginalLabel label={estimateTitleOriginal()} />
          </Typography>
          <Typography component="span" sx={{ fontSize: 22, fontWeight: 900 }}>
            {m.year_summary_estimate_tax_amount({
              amount: formatEuros(estimate.tax ?? 0),
            })}
          </Typography>
          <Typography
            component="p"
            sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.35 }}
          >
            {m.year_summary_estimate_caveats({
              rate: formatShare(CAPITAL_INCOME_RATE_BASIS_POINTS),
              limit: formatEuros(CAPITAL_INCOME_LIMIT_CENTS),
              upperRate: formatShare(UPPER_RATE_BASIS_POINTS),
            })}
          </Typography>
        </Stack>
      )
  }
}

/**
 * The rental income after costs of the cards' flats, and the capital income
 * tax estimate for the own share (openspec: year-summary).
 */
function EstimateCard(props: {
  cards: FlatCard[]
  holder: YearSummaryView['holder']
}) {
  const estimate = yearEstimate(props.cards, props.holder)
  return (
    <Stack
      component="section"
      aria-labelledby="estimate-title"
      sx={{
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        px: 2,
        py: 1.75,
        gap: 1.25,
      }}
    >
      <Typography
        id="estimate-title"
        component="h2"
        sx={{ fontSize: 16, fontWeight: 900 }}
      >
        {m.year_summary_estimate_title()}
      </Typography>
      <Stack sx={{ gap: 0.5 }}>
        <EstimateLine label={m.year_summary_income()} cents={estimate.income} />
        <EstimateLine label={m.year_summary_costs()} cents={estimate.costs} />
        <EstimateLine
          label={m.year_summary_estimate_net()}
          cents={estimate.net}
          strong
        />
      </Stack>
      <EstimateBox estimate={estimate} />
    </Stack>
  )
}

const CardLink = createLink(ButtonBase)
const AddFlatLink = createLink(Button)

/** The share line of a card: the holder's, or each owner's on a whole flat. */
function shareLine(card: FlatCard, holder: YearSummaryView['holder']): string {
  if (holder.kind === 'whole') {
    return card.owners
      .map((owner) =>
        m.year_summary_owner_share({
          name: personName(owner.name),
          share: formatShare(owner.share),
        }),
      )
      .join(' · ')
  }
  return holder.kind === 'own'
    ? m.year_summary_share({ share: formatShare(card.share) })
    : m.year_summary_share_person({ share: formatShare(card.share) })
}

/** The card that opens the tax help (openspec: tax-help), for everyone. */
function TaxHelpCard() {
  return (
    <CardLink
      to="/year-summary/ask"
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        textAlign: 'left',
        gap: 1.5,
        minHeight: 64,
        bgcolor: roles.tint.lavender,
        borderRadius: `${String(radii.card)}px`,
        px: 2,
        py: 1.5,
        fontFamily: 'inherit',
      }}
    >
      <Stack sx={{ minWidth: 0 }}>
        <Typography component="h2" sx={{ fontSize: 16, fontWeight: 900 }}>
          {m.tax_help_title()}
        </Typography>
        <Typography
          component="span"
          sx={{ fontSize: 13, fontWeight: 700, color: 'text.secondary' }}
        >
          {m.tax_help_card_text()}
        </Typography>
      </Stack>
      <Chevron />
    </CardLink>
  )
}

function Card(props: {
  card: FlatCard
  year: number
  holder: YearSummaryView['holder']
}) {
  const { card } = props
  const company = companyLine(card)
  return (
    <CardLink
      to="/year-summary/$propertyId"
      params={{ propertyId: card.propertyId }}
      search={{ year: props.year, person: personParam(props.holder) }}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        // ButtonBase centres its content; in a grid row of taller cards the
        // content starts at the top.
        justifyContent: 'flex-start',
        textAlign: 'left',
        gap: 1.25,
        bgcolor: 'background.paper',
        border: `1px solid ${roles.line.card}`,
        borderRadius: `${String(radii.card)}px`,
        px: 2,
        py: 1.75,
        fontFamily: 'inherit',
      }}
    >
      <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
        <Stack sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 900 }}>
            {card.streetAddress}
          </Typography>
          {company === null ? null : (
            <Typography
              component="span"
              sx={{
                fontSize: 12,
                fontWeight: 700,
                color: 'text.secondary',
              }}
            >
              {company}
            </Typography>
          )}
          <Typography
            component="span"
            sx={{ fontSize: 12, fontWeight: 800, color: 'text.secondary' }}
          >
            {shareLine(card, props.holder)}
          </Typography>
        </Stack>
        <Box sx={{ color: 'text.secondary', display: 'flex', pt: 0.25 }}>
          <Chevron />
        </Box>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
        <Figure label={m.year_summary_income()} amount={card.income} />
        <Figure label={m.year_summary_costs()} amount={card.costs} />
      </Box>
      <CheckChips checks={card.checks} />
    </CardLink>
  )
}

function introTitle(holder: YearSummaryView['holder'], count: number): string {
  switch (holder.kind) {
    case 'own':
      return m.year_summary_intro_title({ count })
    case 'whole':
      return m.year_summary_whole_title({ count })
    case 'person':
      return m.year_summary_person_title({
        count,
        name: personName(holder.name),
      })
  }
}

function notIncludedText(
  holder: YearSummaryView['holder'],
  notIncluded: YearSummaryView['notIncluded'],
  year: string,
): string {
  const flats = formatList(notIncluded.map((f) => f.streetAddress))
  const count = notIncluded.length
  return holder.kind === 'person'
    ? m.year_summary_person_not_included({
        count,
        flats,
        name: personName(holder.name),
        year,
      })
    : m.year_summary_not_included({ count, flats, year })
}

/**
 * One column on a phone. From `lg` the flats are on the left and the result
 * with the reminders on the right, in the same order, so nothing is rendered
 * twice but the flats themselves (spec: "The year summary as a table on wide
 * screens").
 */
const summaryGrid = {
  display: { xs: 'flex', lg: 'grid' },
  flexDirection: 'column',
  gridTemplateColumns: 'minmax(0, 1fr) 340px',
  // The last row takes what the side column needs beyond the others, so a
  // tall side column leaves no gaps between the rows on the left.
  gridTemplateRows: 'repeat(5, max-content) 1fr',
  gridAutoRows: 'max-content',
  alignContent: 'start',
  columnGap: 2.5,
  rowGap: 1.5,
} as const

/** The tax help and the choice of the person, side by side from `lg`. */
const topRow = {
  display: { xs: 'contents', lg: 'grid' },
  gridAutoFlow: 'column',
  gridAutoColumns: 'minmax(0, 1fr)',
  gap: 1.5,
} as const

/** Beside every row of the left column but the first. */
const sideColumn = {
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
  gridColumn: 2,
  gridRow: '2 / -1',
} as const

export function YearSummaryPage(props: Props) {
  const { view } = props
  const flats = sortByStreetAddress(view.flats, getLocale())
  const notIncluded = sortByStreetAddress(view.notIncluded, getLocale())
  const first = view.years.at(0)
  const last = view.years.at(-1)
  const year = String(view.year)
  const months = monthsSoFar(view.year, view.today)

  return (
    <Page
      width="wide"
      sx={{ maxWidth: { xs: layout.column.list, lg: layout.column.wide } }}
    >
      <Box
        component="header"
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '44px 1fr 44px', lg: '44px auto 44px' },
          justifyContent: { lg: 'start' },
          alignItems: 'center',
          columnGap: { lg: 1 },
          px: 1.5,
          pt: 2,
          pb: 0.25,
        }}
      >
        <IconButton
          aria-label={m.year_summary_previous_year()}
          disabled={first === undefined || view.year <= first}
          onClick={() => {
            props.onYear(view.year - 1)
          }}
        >
          <Chevron back />
        </IconButton>
        <Stack sx={{ alignItems: 'center' }}>
          <Typography
            component="span"
            sx={{ fontSize: 12, fontWeight: 800, color: 'text.secondary' }}
          >
            {m.year_summary_kicker()}
          </Typography>
          <Typography
            variant="h3"
            component="h1"
            sx={{ fontSize: 22, letterSpacing: '-0.02em' }}
          >
            {year}
          </Typography>
          {months ? (
            <Typography
              component="span"
              sx={{ fontSize: 12, fontWeight: 800, color: 'text.secondary' }}
            >
              {months}
            </Typography>
          ) : null}
        </Stack>
        <IconButton
          aria-label={m.year_summary_next_year()}
          disabled={last === undefined || view.year >= last}
          onClick={() => {
            props.onYear(view.year + 1)
          }}
        >
          <Chevron />
        </IconButton>
      </Box>
      <Stack
        component="main"
        sx={{ ...summaryGrid, flex: 1, px: 2.5, pt: 0.75, pb: 2 }}
      >
        <Box sx={{ ...topRow, gridColumn: flats.length === 0 ? '1 / -1' : 1 }}>
          <TaxHelpCard />
          {view.people.length > 0 || view.holder.kind !== 'own' ? (
            <HolderChoice
              holder={view.holder}
              people={view.people}
              counts={view.counts}
              onChoose={props.onPerson}
            />
          ) : null}
        </Box>
        {flats.length === 0 ? (
          <Stack
            component="section"
            aria-labelledby="year-summary-empty-title"
            sx={{
              bgcolor: 'background.paper',
              border: `1px solid ${roles.line.card}`,
              borderRadius: '24px',
              px: 2.75,
              py: 3.5,
              mt: 5,
              gridColumn: '1 / -1',
              gap: 1.25,
              alignItems: 'center',
              textAlign: 'center',
            }}
          >
            <Typography
              id="year-summary-empty-title"
              component="h2"
              sx={{ fontSize: 19, fontWeight: 900 }}
            >
              {m.year_summary_empty_title({ year })}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {view.holder.kind === 'person'
                ? m.year_summary_person_empty_text({
                    name: personName(view.holder.name),
                    year,
                  })
                : m.year_summary_empty_text()}
              {view.holder.kind === 'own' && notIncluded.length > 0
                ? ` ${m.year_summary_empty_seen({ count: notIncluded.length, year })}`
                : null}
            </Typography>
            {view.holder.kind === 'own' && notIncluded.length === 0 ? (
              <AddFlatLink to="/properties/new" color="accent" sx={{ mt: 1 }}>
                {m.property_add()}
              </AddFlatLink>
            ) : null}
          </Stack>
        ) : (
          <>
            <Stack
              component="section"
              sx={{
                bgcolor: roles.hero.main,
                color: roles.hero.contrastText,
                borderRadius: '24px',
                px: 2.5,
                py: 2,
                gap: 0.5,
              }}
            >
              <Typography
                component="span"
                sx={{
                  fontSize: 13,
                  fontWeight: 800,
                  color: roles.hero.muted,
                }}
              >
                {introTitle(view.holder, flats.length)}
              </Typography>
              <Typography
                component="span"
                sx={{ fontSize: 15, fontWeight: 800, lineHeight: 1.35 }}
              >
                {view.holder.kind === 'whole'
                  ? m.year_summary_whole_intro()
                  : view.holder.kind === 'person'
                    ? m.year_summary_person_intro()
                    : m.year_summary_intro()}
              </Typography>
            </Stack>
            {/* Beside the choices above from `lg`. */}
            <Box sx={{ gridColumn: 2, gridRow: 1 }}>
              <PdfButton year={view.year} person={personParam(view.holder)} />
            </Box>
            {view.holder.kind === 'person' ? (
              <Stack
                component="section"
                role="note"
                sx={{
                  bgcolor: roles.tint.lavender,
                  borderRadius: `${String(radii.tile)}px`,
                  px: 1.75,
                  py: 1.5,
                  gap: 0.25,
                }}
              >
                <Typography
                  component="span"
                  sx={{ fontSize: 13, fontWeight: 900 }}
                >
                  {m.year_summary_person_band_title()}
                </Typography>
                <Typography
                  component="span"
                  sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.35 }}
                >
                  {m.year_summary_person_band_text()}
                </Typography>
              </Stack>
            ) : null}
            <Stack
              component="section"
              aria-label={m.properties_title()}
              sx={{
                display: { xs: 'grid', lg: 'none' },
                gridTemplateColumns: cardGridColumns,
                gap: 1.25,
              }}
            >
              {flats.map((card) => (
                <Card
                  key={card.propertyId}
                  card={card}
                  year={view.year}
                  holder={view.holder}
                />
              ))}
            </Stack>
            <Box sx={{ display: { xs: 'none', lg: 'block' }, minWidth: 0 }}>
              <FlatsTable
                flats={flats}
                search={{
                  year: view.year,
                  person: personParam(view.holder),
                }}
                onFlat={props.onFlat}
                lines={(card) => [
                  ...[companyLine(card)].filter((line) => line !== null),
                  shareLine(card, view.holder),
                ]}
                checks={(card) =>
                  card.checks.length === 0 ? null : (
                    <Box sx={{ pt: 0.75 }}>
                      <CheckChips checks={card.checks} />
                    </Box>
                  )
                }
              />
            </Box>
            <Box sx={sideColumn}>
              <EstimateCard cards={view.flats} holder={view.holder} />
              {showsTaxReturnReminders(view, flats.length) ? (
                <TaxReturnReminders />
              ) : null}
            </Box>
            <Stack
              component="section"
              direction="row"
              sx={{
                gap: 1.25,
                alignItems: 'flex-start',
                bgcolor: roles.tint.lavender,
                borderRadius: `${String(radii.tile)}px`,
                px: 1.75,
                py: 1.5,
              }}
            >
              <Box sx={{ display: 'flex', pt: 0.125 }}>
                <svg
                  width={18}
                  height={18}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 11 V16 M12 8 V8.01" />
                </svg>
              </Box>
              <Stack
                sx={{
                  gap: 0.5,
                  fontSize: 13,
                  fontWeight: 700,
                  lineHeight: 1.35,
                }}
              >
                {notIncluded.length > 0 ? (
                  <Typography component="p" sx={{ font: 'inherit' }}>
                    {notIncludedText(view.holder, notIncluded, year)}
                  </Typography>
                ) : null}
                <Typography component="p" sx={{ font: 'inherit' }}>
                  {m.year_summary_not_counted()}
                </Typography>
              </Stack>
            </Stack>
          </>
        )}
      </Stack>
      {props.bottomNav}
    </Page>
  )
}
