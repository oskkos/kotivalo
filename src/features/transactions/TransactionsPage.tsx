// A flat's Entries page (Design canvas: Kirjaukset): one year's entries by
// month, newest first, with the year's income and expenses (openspec:
// transactions, "The entries page"). Owners get New entry.
import { recordingNote } from '#/features/plus/recording-note'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createLink } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { YearChoice } from '#/components/YearChoice'
import type { TransactionCategory } from '#/server/db/schema'
import { EntriesTable } from './EntriesTable'
import { signedAmount } from './signed-amount'
import { ReceiptMark } from './ReceiptMark'
import { DETAILS_TITLE_ID } from './TransactionDetails'
import {
  formatDate,
  formatDayMonth,
  formatMoney,
  formatMoneyChange,
  formatMonth,
} from '#/lib/format'
import { m } from '#/paraglide/messages.js'
import { radii } from '#/theme/tokens'
import { roles } from '#/theme/roles'
import { categoryLabel } from './labels'
import type { TransactionRow } from './transaction.repository.server'
import type { TransactionsView } from './transactions.server'
import { FlatPageHeader } from '#/components/FlatPageHeader'
import { Page } from '#/components/Page'

interface Props {
  view: TransactionsView
  onBack: () => void
  onYear: (year: number) => void
  /** The category in the address; only the table (from 1200 px) uses it. */
  category?: TransactionCategory
  onCategory: (category: TransactionCategory | undefined) => void
  /** Opens an entry from the table. */
  onEntry: (id: string) => void
  /**
   * The entry open at its own address: beside the table from 1200 px, and
   * alone, without the list, in a narrower window (openspec: transactions,
   * "An entry's details beside the entries on wide screens").
   */
  selected?: { id: string; details: ReactNode }
}

const card = {
  bgcolor: 'background.paper',
  border: `1px solid ${roles.line.card}`,
  borderRadius: `${String(radii.card)}px`,
} as const

/** The entries grouped by month, keeping their order (newest first). */
export function byMonth(entries: readonly TransactionRow[]) {
  const months: {
    key: string
    year: number
    month: number
    entries: TransactionRow[]
  }[] = []
  for (const entry of entries) {
    const key = entry.date.slice(0, 7)
    let group = months.at(-1)
    if (group?.key !== key) {
      group = {
        key,
        year: Number(key.slice(0, 4)),
        month: Number(key.slice(5, 7)),
        entries: [],
      }
      months.push(group)
    }
    group.entries.push(entry)
  }
  return months
}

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

const TextLink = createLink(Link)
const RowLink = createLink(Link)
const ButtonLink = createLink(Button)

const PLUS = 'M12 5 V19 M5 12 H19'

const UP = 'M7 17 L17 7 M9 7 H17 V15'
const DOWN = 'M17 7 L7 17 M7 9 V17 H15'

function Total(props: { label: string; amount: string }) {
  return (
    <Stack sx={{ ...card, borderRadius: '18px', px: 1.75, py: 1.5, gap: 0.25 }}>
      <Typography
        variant="body2"
        sx={{ fontWeight: 800, color: 'text.secondary' }}
      >
        {props.label}
      </Typography>
      <Typography sx={{ fontSize: 22, fontWeight: 900 }}>
        {props.amount}
      </Typography>
    </Stack>
  )
}

export function EntryRow(props: {
  entry: TransactionRow
  propertyId: string
  first: boolean
  /** The date with its year, where the rows aren't grouped by month. */
  withYear?: boolean
}) {
  const { entry } = props
  const income = entry.type === 'income'
  const date = props.withYear
    ? formatDate(entry.date)
    : formatDayMonth(entry.date)
  const details = [date, entry.note].filter(Boolean).join(' · ')
  return (
    <Box
      component="li"
      sx={{
        borderTop: props.first ? 'none' : `1px solid ${roles.line.divider}`,
      }}
    >
      <RowLink
        to="/properties/$propertyId/transactions/$transactionId"
        params={{ propertyId: props.propertyId, transactionId: entry.id }}
        underline="none"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          minHeight: 64,
          px: 1.75,
          py: 1,
          color: 'text.primary',
        }}
      >
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: '19px',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: income ? roles.tint.lavender : roles.tint.yellow,
          }}
        >
          <Icon path={income ? DOWN : UP} size={18} />
        </Box>
        <Stack sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 900 }}>
            {categoryLabel[entry.category]()}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {details}
          </Typography>
        </Stack>
        {entry.hasReceipt ? <ReceiptMark /> : null}
        <Typography
          sx={{ fontSize: 16, fontWeight: 900, whiteSpace: 'nowrap' }}
        >
          {signedAmount(entry)}
        </Typography>
      </RowLink>
    </Box>
  )
}

export function TransactionsPage(props: Props) {
  const { view } = props
  // An owner of a read-only flat sees the data but adds nothing (plus).
  const canRecord = view.canRecord
  const months = byMonth(view.entries)
  const { selected } = props
  // An open entry takes the list's place below `lg`.
  const listOnly = {
    display: { xs: selected ? 'none' : 'flex', lg: 'flex' },
    flexDirection: 'column',
  } as const
  const years = (
    <YearChoice
      label={m.transactions_year()}
      years={view.years}
      year={view.year}
      onYear={props.onYear}
    />
  )
  return (
    <Page width="wide">
      <Box sx={listOnly}>
        <FlatPageHeader
          title={m.transactions_title()}
          line={view.property.streetAddress}
          backLabel={m.amounts_back()}
          onBack={props.onBack}
          wideActions={
            <>
              {years}
              {canRecord ? (
                <ButtonLink
                  to="/transactions/new"
                  search={{ propertyId: view.property.id }}
                  variant="contained"
                  startIcon={<Icon path={PLUS} size={20} />}
                  sx={{ minHeight: 44, borderRadius: 999, px: 2.5 }}
                >
                  {m.transactions_new()}
                </ButtonLink>
              ) : null}
            </>
          }
        />
      </Box>
      <Box
        component="main"
        sx={{
          flex: 1,
          display: { xs: 'flex', lg: 'grid' },
          flexDirection: 'column',
          gridTemplateColumns: selected
            ? {
                lg: 'minmax(0, 1fr) 360px',
                xl: 'minmax(0, 1fr) 420px',
              }
            : { lg: 'minmax(0, 1fr)' },
          alignItems: { lg: 'start' },
          columnGap: 2.5,
          px: { xs: selected ? 0 : 2.5, lg: 2.5 },
          pt: { xs: selected ? 0 : 1.25, lg: 1.25 },
          pb: { xs: selected ? 0 : 3, lg: 3 },
        }}
      >
        <Stack sx={{ ...listOnly, gap: 1.5, minWidth: 0 }}>
          <Box sx={{ display: { lg: 'none' } }}>{years}</Box>
          <Box
            component="section"
            aria-label={m.transactions_totals()}
            sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}
          >
            <Total
              label={m.transactions_income()}
              amount={formatMoneyChange(view.totals.income)}
            />
            <Total
              label={m.transactions_expenses()}
              amount={
                view.totals.expense === 0
                  ? formatMoney(0)
                  : formatMoneyChange(-view.totals.expense)
              }
            />
          </Box>
          <Box
            sx={{
              bgcolor: roles.tint.lavender,
              borderRadius: `${String(radii.tile)}px`,
              px: 1.75,
              py: 1.5,
              fontSize: 13,
              fontWeight: 700,
              lineHeight: 1.4,
            }}
          >
            {m.transactions_computed_note()}{' '}
            <TextLink
              to="/properties/$propertyId/amounts"
              params={{ propertyId: view.property.id }}
              sx={{ fontWeight: 900 }}
            >
              {m.amounts_title()}
            </TextLink>
          </Box>
          {months.length === 0 ? (
            <Stack
              component="section"
              sx={{
                ...card,
                px: 2.5,
                py: 3,
                gap: 1.25,
                alignItems: 'center',
                textAlign: 'center',
              }}
            >
              <Typography variant="h3" component="h2" sx={{ fontSize: 17 }}>
                {m.transactions_empty_title({ year: String(view.year) })}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {m.transactions_empty_text()}
              </Typography>
            </Stack>
          ) : (
            <>
              <EntriesTable
                propertyId={view.property.id}
                entries={view.entries}
                category={props.category}
                onCategory={props.onCategory}
                selectedId={selected?.id}
                onEntry={props.onEntry}
              />
              <Box sx={{ display: { xs: 'contents', lg: 'none' } }}>
                {months.map((group) => {
                  const heading = formatMonth(group.year, group.month)
                  return (
                    <Stack
                      key={group.key}
                      component="section"
                      aria-label={heading}
                      sx={{ gap: 0.75 }}
                    >
                      <Typography
                        variant="h3"
                        component="h2"
                        sx={{ fontSize: 15, mt: 0.5 }}
                      >
                        {heading}
                      </Typography>
                      <Box
                        component="ul"
                        sx={{
                          ...card,
                          m: 0,
                          p: 0,
                          listStyle: 'none',
                          overflow: 'hidden',
                        }}
                      >
                        {group.entries.map((entry, i) => (
                          <EntryRow
                            key={entry.id}
                            entry={entry}
                            propertyId={view.property.id}
                            first={i === 0}
                          />
                        ))}
                      </Box>
                    </Stack>
                  )
                })}
              </Box>
            </>
          )}
          {recordingNote(view) ? (
            <Typography variant="body2" color="text.secondary">
              {recordingNote(view)}
            </Typography>
          ) : null}
        </Stack>
        {selected ? (
          <Stack
            key={selected.id}
            component="section"
            aria-labelledby={DETAILS_TITLE_ID}
            sx={{
              flex: { xs: 1, lg: 'none' },
              position: { lg: 'sticky' },
              top: { lg: 16 },
              // The panel scrolls by itself when it is taller than the window.
              maxHeight: { lg: 'calc(100dvh - 32px)' },
              overflowY: { lg: 'auto' },
              bgcolor: { lg: 'background.paper' },
              border: { lg: `1px solid ${roles.line.card}` },
              borderRadius: { lg: `${String(radii.card)}px` },
            }}
          >
            {selected.details}
          </Stack>
        ) : null}
      </Box>
      {canRecord && !selected ? (
        <Box
          component="footer"
          sx={{
            display: { lg: 'none' },
            position: 'sticky',
            bottom: 0,
            px: 2.5,
            pt: 1.5,
            pb: 3.5,
            bgcolor: 'background.default',
            borderTop: `1px solid ${roles.line.card}`,
          }}
        >
          <ButtonLink
            to="/transactions/new"
            search={{ propertyId: view.property.id }}
            variant="contained"
            fullWidth
            startIcon={<Icon path={PLUS} size={20} />}
            sx={{ minHeight: 56, borderRadius: 999, fontSize: 17 }}
          >
            {m.transactions_new()}
          </ButtonLink>
        </Box>
      ) : null}
    </Page>
  )
}
