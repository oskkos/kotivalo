import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { amountsOf } from '#/test/statistics'
import { sideTotal, type BreakdownKey } from './breakdown'
import { chartHeight } from './chart-width'
import { yOn } from './EuroAxis'
import { FiguresTable } from './FiguresTable'
import {
  categoriesIn,
  IncomeCostsChart,
  IncomeCostsLegend,
} from './IncomeCostsChart'
import { NetResultChart } from './NetResultChart'
import { RentChargesChart } from './RentChargesChart'
import type { Bar } from './figures'
import { euroScale } from './scale'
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

const monthOf = (
  key: string,
  cents: Partial<Record<BreakdownKey, number>>,
): Bar => {
  const amounts = amountsOf(cents)
  const income = sideTotal(amounts, 'income')
  const costs = sideTotal(amounts, 'costs')
  return {
    key,
    from: key,
    to: key,
    amounts,
    income,
    costs,
    net: income - costs,
    partial: false,
  }
}

const february = monthOf('2027-02', {
  rent_payments: 89000,
  other_income: 5000,
  maintenance_charge: 20000,
  annual_repairs: 12000,
  other_costs: 1500,
})

/** The categories of a bar from zero up, and each segment's lower and upper edge. */
const stackOf = (container: HTMLElement, testId: string, i = 0) =>
  Array.from(
    container
      .querySelectorAll(`[data-testid="${testId}"]`)
      [i].querySelectorAll('path'),
  ).map((path) => {
    // The side ends where the upper corner's curve, `radius` high, begins.
    const [, bottom, side, radius] =
      /^M[\d.]+ ([\d.]+) V([\d.]+) q0 -?([\d.]+)/.exec(
        path.getAttribute('d') ?? '',
      ) ?? []
    return {
      key: path.getAttribute('data-category'),
      bottom: Number(bottom),
      top: Number(side) - Number(radius),
    }
  })

describe('Income and costs by category', () => {
  test('the segments are stacked from zero in the order of the categories', () => {
    const { container } = render(
      <IncomeCostsChart label="Tulot ja kulut" bars={[february]} />,
    )
    expect(
      screen.getByRole('img', { name: 'Tulot ja kulut' }),
    ).toBeInTheDocument()
    const zero = Number(
      container.querySelector('svg > line')?.getAttribute('y1'),
    )
    const income = stackOf(container, 'income-bar')
    const costs = stackOf(container, 'costs-bar')
    expect(income.map(({ key }) => key)).toEqual([
      'rent_payments',
      'other_income',
    ])
    // Financing charges, usage charges and improvements have no amount.
    expect(costs.map(({ key }) => key)).toEqual([
      'maintenance_charge',
      'annual_repairs',
      'other_costs',
    ])
    for (const stack of [income, costs]) {
      expect(stack[0].bottom).toBeCloseTo(zero)
      stack.slice(1).forEach((segment, i) => {
        // Above the one before, with the card showing between them.
        expect(segment.bottom).toBeLessThanOrEqual(stack[i].top)
      })
    }
    // Each bar ends at its side's total on the axis.
    const y = yOn(euroScale([february.income, february.costs]))
    expect(income.at(-1)?.top).toBeCloseTo(y(94000))
    expect(costs.at(-1)?.top).toBeCloseTo(y(33500))
  })

  test('a month without income has a costs bar only', () => {
    const { container } = render(
      <IncomeCostsChart
        label="x"
        bars={[monthOf('2027-01', { maintenance_charge: 20000 }), february]}
      />,
    )
    expect(stackOf(container, 'income-bar', 0)).toEqual([])
    expect(stackOf(container, 'costs-bar', 0)).toHaveLength(1)
  })

  test.each([1, 12])('%i months each have two bars that fit', (count) => {
    const { container } = render(
      <IncomeCostsChart
        label="x"
        bars={Array.from({ length: count }, (_, i) => ({
          ...february,
          key: `2026-${String(i + 1).padStart(2, '0')}`,
        }))}
      />,
    )
    const starts = ['income-bar', 'costs-bar'].map((testId) =>
      Array.from(
        container.querySelectorAll(
          `[data-testid="${testId}"] path:first-child`,
        ),
      ).map((path) => {
        const d = path.getAttribute('d') ?? ''
        const [, x] = /^M([\d.]+) /.exec(d) ?? []
        const [, right] = /H([\d.]+)/.exec(d) ?? []
        return { x: Number(x), right: Number(right) }
      }),
    )
    const [income, costs] = starts
    expect(income).toHaveLength(count)
    expect(costs).toHaveLength(count)
    income.forEach((bar, i) => {
      expect(bar.right).toBeLessThan(costs[i].x)
      const next = i + 1 < count ? income[i + 1].x : 352
      expect(costs[i].right).toBeLessThan(next)
    })
  })

  test('the legend names the categories of any bar, with the sums of the period', () => {
    const year = monthOf('2026', { rent_payments: 89000, improvements: 300000 })
    const categories = categoriesIn([year, february])
    expect(categories).toEqual([
      'rent_payments',
      'other_income',
      'maintenance_charge',
      'annual_repairs',
      'improvements',
      'other_costs',
    ])
    render(
      <IncomeCostsLegend categories={categories} amounts={february.amounts} />,
    )
    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual([
      'Rent payments€890.00',
      'Other income€50.00',
      'Maintenance charge€200.00',
      'Annual repairs€120.00',
      'Improvements€0.00',
      'Other expenses€15.00',
    ])
    expect(screen.getByTestId('income-sums')).toHaveTextContent('Income€940.00')
    expect(screen.getByTestId('costs-sums')).toHaveTextContent('Costs€335.00')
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
  test('a year is named at its January, the ends by their months', () => {
    const { container } = render(
      <RentChargesChart
        trend={{
          ...trend,
          from: '2025-10',
          to: '2026-12',
          steps: [{ month: '2025-10', rent: 89000, charges: 18000 }],
        }}
        label="x"
        names={{ rent: 'Vuokra', charges: 'Vastikkeet' }}
      />,
    )
    const texts = Array.from(container.querySelectorAll('svg text')).map(
      (text) => text.textContent,
    )
    expect(texts).toEqual(
      expect.arrayContaining(['10/2025', '2026', '12/2026']),
    )
    expect(texts).not.toContain('2025')
    const year = screen
      .getAllByText('2026')
      .find((text) => text.closest('[data-testid="axis-year"]'))
    // 3 months of 15, from the plot's left edge at 56 in a plot 282 wide.
    expect(Number(year?.getAttribute('x'))).toBeCloseTo(56 + (3 / 15) * 282)
  })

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

describe('Charts at the width of their box', () => {
  const observers: ((width: number) => void)[] = []
  beforeEach(() => {
    class FakeResizeObserver {
      private readonly callback: ResizeObserverCallback
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback
      }
      observe() {
        observers.push((width) => {
          this.callback(
            [{ contentRect: { width } } as ResizeObserverEntry],
            this,
          )
        })
      }
      disconnect() {
        observers.length = 0
      }
      unobserve() {
        observers.length = 0
      }
    }
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  })
  afterEach(() => {
    observers.length = 0
    vi.unstubAllGlobals()
  })

  const textSizes = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('svg text')).map((text) =>
      text.getAttribute('font-size'),
    )

  test('the net result is drawn at its width with the same text size', () => {
    const { container } = render(
      <NetResultChart
        label="x"
        bars={[bar('2027-01', 63000), bar('2027-02', -211000)]}
      />,
    )
    const svg = container.querySelector('svg')
    expect(svg?.getAttribute('viewBox')).toBe('0 0 360 200')
    const before = textSizes(container)
    act(() => {
      observers[0](720)
    })
    expect(svg?.getAttribute('viewBox')).toBe('0 0 720 300')
    expect(textSizes(container)).toEqual(before)
    const zero = container.querySelector('svg > line')
    expect(zero?.getAttribute('x2')).toBe('712')
  })

  test('the income and costs and the rent and charges follow their width', () => {
    const income = render(<IncomeCostsChart label="x" bars={[february]} />)
    const rent = render(
      <RentChargesChart
        label="y"
        names={{ rent: 'Vuokra', charges: 'Vastike' }}
        trend={trend}
      />,
    )
    act(() => {
      observers.forEach((resize) => {
        resize(540)
      })
    })
    expect(income.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 540 300',
    )
    expect(rent.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 540 270',
    )
  })

  test('the height grows with the width up to 1.5 times the phone`s', () => {
    const phone = { width: 360, height: 200 }
    expect(chartHeight(phone, 300)).toBe(200)
    expect(chartHeight(phone, 360)).toBe(200)
    expect(chartHeight(phone, 450)).toBe(250)
    expect(chartHeight(phone, 1500)).toBe(300)
  })

  test('without a ResizeObserver a chart stays at the phone`s width', () => {
    vi.unstubAllGlobals()
    const { container } = render(
      <NetResultChart label="x" bars={[bar('2027-01', 63000)]} />,
    )
    expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 360 200',
    )
  })
})
