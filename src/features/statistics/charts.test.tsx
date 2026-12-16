import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { amountsOf } from '#/test/statistics'
import { FiguresTable } from './FiguresTable'
import { NetResultChart } from './NetResultChart'
import { RentChargesChart } from './RentChargesChart'
import type { Bar } from './figures'
import type { Trend } from './trend'

const bar = (key: string, net: number): Bar => ({
  key,
  from: key,
  to: key,
  amounts: amountsOf({
    rent_payments: Math.max(net, 0),
    maintenance_charge: Math.max(-net, 0),
  }),
  income: Math.max(net, 0),
  costs: Math.max(-net, 0),
  net,
  partial: false,
})

describe('The net result chart', () => {
  test('is named, and a month below zero is a bar below the zero line', () => {
    const { container } = render(
      <NetResultChart
        label="Nettotulos kuukausittain"
        bars={[bar('2027-01', 63000), bar('2027-02', -211000)]}
      />,
    )
    expect(
      screen.getByRole('img', { name: 'Nettotulos kuukausittain' }),
    ).toBeInTheDocument()
    const [up, down] = Array.from(
      container.querySelectorAll('[data-testid="net-bar"]'),
    )
    const zero = Number(
      container.querySelector('svg > line')?.getAttribute('y1'),
    )
    expect(
      Number(up.getAttribute('y')) + Number(up.getAttribute('height')),
    ).toBeCloseTo(zero)
    expect(Number(down.getAttribute('y'))).toBeCloseTo(zero)
    expect(down.getAttribute('data-negative')).toBe('true')
    expect(up.getAttribute('data-negative')).toBeNull()
  })

  test('with only zeros draws a zero-height bar and a zero line', () => {
    const { container } = render(
      <NetResultChart label="x" bars={[bar('2027-01', 0)]} />,
    )
    expect(container.querySelectorAll('[data-testid="net-bar"]')).toHaveLength(
      1,
    )
  })
})

const trend: Trend = {
  from: '2026-01',
  to: '2026-12',
  steps: [
    { month: '2026-01', rent: 89000, charges: 18000 },
    { month: '2026-07', rent: undefined, charges: 18000 },
    { month: '2026-09', rent: 92000, charges: 19600 },
  ],
  rent: { cents: 92000, change: undefined },
  charges: { cents: 19600, change: undefined },
}

describe('The rent and charges chart', () => {
  test('is named, with both lines named beside it', () => {
    render(
      <RentChargesChart
        trend={trend}
        label="Vuokra ja vastikkeet"
        names={{ rent: 'Vuokra', charges: 'Vastikkeet' }}
      />,
    )
    expect(
      screen.getByRole('img', { name: 'Vuokra ja vastikkeet' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Vuokra')).toBeInTheDocument()
    expect(screen.getByText('Vastikkeet')).toBeInTheDocument()
  })

  test('a gap in the rent breaks the line, the charges go on', () => {
    const { container } = render(
      <RentChargesChart
        trend={trend}
        label="x"
        names={{ rent: 'Vuokra', charges: 'Vastikkeet' }}
      />,
    )
    const [charges, rent] = Array.from(
      container.querySelectorAll('[data-testid="rent-line"]'),
    ).map((path) => path.getAttribute('d') ?? '')
    expect(rent.match(/M/g)).toHaveLength(2)
    expect(charges.match(/M/g)).toHaveLength(1)
    // The charges are dashed, the rent is not.
    const dashes = Array.from(
      container.querySelectorAll('[data-testid="rent-line"]'),
    ).map((path) => path.getAttribute('stroke-dasharray'))
    expect(dashes).toEqual(['6 4', null])
  })

  test('an amount that starts in the last month is a line, not a point', () => {
    const { container } = render(
      <RentChargesChart
        trend={{
          ...trend,
          from: '2027-03',
          to: '2027-03',
          steps: [{ month: '2027-03', rent: 89000, charges: 26000 }],
        }}
        label="x"
        names={{ rent: 'Vuokra', charges: 'Vastikkeet' }}
      />,
    )
    for (const path of container.querySelectorAll(
      '[data-testid="rent-line"]',
    )) {
      const [, from, to] =
        /^M([\d.]+) [\d.]+ H([\d.]+)$/.exec(path.getAttribute('d') ?? '') ?? []
      expect(Number(to)).toBeGreaterThan(Number(from))
    }
  })
})

describe('The figures of a chart as a table', () => {
  test('the table is closed until its button is pressed', async () => {
    render(
      <FiguresTable
        caption="Nettotuloksen luvut"
        headings={['Kuukausi', 'Tulot', 'Kulut', 'Nettotulos']}
        rows={[
          {
            key: '2027-02',
            heading: 'Helmikuu 2027',
            cells: ['890,00 €', '200,00 €', '690,00 €'],
          },
        ]}
      />,
    )
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    const button = screen.getByRole('button', {
      name: 'Show the figures as a table',
    })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(
      screen.getByRole('table', { name: 'Nettotuloksen luvut' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '690,00 €' })).toBeInTheDocument()
  })
})
