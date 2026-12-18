// The drawing the app's PDFs share (openspec: year-summary, rent-invoices):
// the A4 sheet with its margins, the logo, the font, and the blocks both
// documents are made of (paragraphs, label and value pairs, tables), drawn
// with jsPDF. This is the only module that imports the PDF library, and the
// browser loads it only when a PDF is asked for. Every string goes through
// pdfText first, because the standard font has no arrow and no letters beyond
// Windows-1252. A document's own layout (its first page's head, its own kinds
// of block) is a subclass.
import { jsPDF } from 'jspdf'
import { colors } from '#/theme/tokens'
import { pdfText } from './pdf-text'
import type { PdfColumn, SharedBlock } from './types'

export const MARGIN = 40
export const PAGE_WIDTH = 595.28
export const PAGE_HEIGHT = 841.89
export const WIDTH = PAGE_WIDTH - 2 * MARGIN
const BOTTOM = PAGE_HEIGHT - 48
const LOGO_PATH = '/email/logo.png'
const LOGO_RATIO = 246 / 64

export type Rgb = [number, number, number]

const rgb = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

export const TEXT = rgb(colors.plum)
export const MUTED = rgb(colors.plumMuted)
export const LINE = rgb(colors.cardBorder)
export const BAND = rgb(colors.lavenderTint)

export interface RenderOptions {
  /** The logo's PNG bytes; the default fetches it. Null goes without. */
  loadLogo?: () => Promise<Uint8Array | null>
  /** Compress the streams; tests turn it off to read the text. */
  compress?: boolean
}

async function fetchLogo(): Promise<Uint8Array | null> {
  try {
    const response = await fetch(LOGO_PATH)
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : null
  } catch {
    return null
  }
}

/** The logo's bytes, or null when it can't be loaded. */
export async function loadLogoOf(
  options: RenderOptions,
): Promise<Uint8Array | null> {
  return (options.loadLogo ?? fetchLogo)().catch(() => null)
}

type CellKind = 'header' | 'stacked' | 'plain'

interface CellLine {
  text: string
  part: number
}

const cellKind = (column: PdfColumn | undefined): CellKind =>
  column?.stacked === true ? 'stacked' : 'plain'

function columnStarts(columns: PdfColumn[]): number[] {
  let x = MARGIN
  return columns.map((column) => {
    const start = x
    x += column.width * WIDTH
    return start
  })
}

/** One pass of drawing on A4 sheets, from the top margin down. */
export abstract class Sheet {
  readonly pdf: jsPDF
  protected y = MARGIN
  /** Where a sheet's content must end; a subclass that reserves the foot of the sheet lowers it. */
  protected bottom = BOTTOM

  constructor(
    protected readonly logo: Uint8Array | null,
    compress: boolean,
  ) {
    this.pdf = new jsPDF({ unit: 'pt', format: 'a4', compress })
    this.pdf.setLineWidth(0.5)
  }

  /** What a sheet that continues the page starts with, after a page break. */
  protected abstract continuePage(): void

  /** The footer's text of each sheet, drawn once the sheets are known. */
  protected footers(text: (page: number, pages: number) => string): void {
    const pages = this.pdf.getNumberOfPages()
    for (let n = 1; n <= pages; n += 1) {
      this.pdf.setPage(n)
      this.style(8, 'normal', MUTED)
      this.pdf.text(pdfText(text(n, pages)), MARGIN, PAGE_HEIGHT - 28)
    }
  }

  protected style(size: number, weight: 'normal' | 'bold', color: Rgb) {
    this.pdf.setFont('helvetica', weight)
    this.pdf.setFontSize(size)
    this.pdf.setTextColor(...color)
  }

  protected lines(text: string, width: number): string[] {
    return this.pdf.splitTextToSize(pdfText(text), width) as string[]
  }

  /** Starts a new sheet when `height` doesn't fit; true if it did. */
  protected ensure(height: number): boolean {
    if (this.y + height <= this.bottom) {
      return false
    }
    this.pdf.addPage()
    this.continuePage()
    return true
  }

  /** Draws the logo at the margin and moves below it. */
  protected drawLogo(height: number) {
    if (this.logo) {
      this.pdf.addImage(
        this.logo,
        'PNG',
        MARGIN,
        this.y,
        height * LOGO_RATIO,
        height,
      )
    }
    this.y += height + 14
  }

  protected band(band: { title: string; text: string }) {
    const text = this.lines(band.text, WIDTH - 20)
    const height = 12 + 13 + text.length * 11.5
    this.pdf.setFillColor(...BAND)
    this.pdf.roundedRect(MARGIN, this.y, WIDTH, height, 6, 6, 'F')
    this.style(9.5, 'bold', TEXT)
    this.pdf.text(pdfText(band.title), MARGIN + 10, this.y + 15)
    this.style(9, 'normal', TEXT)
    this.pdf.text(text, MARGIN + 10, this.y + 28)
    this.y += height + 10
  }

  /** A shared block, after the space between blocks. */
  protected block(block: SharedBlock) {
    this.y += 12
    switch (block.kind) {
      case 'paragraph':
        this.paragraph(block.text, block.muted === true)
        break
      case 'pairs':
        this.pairs(block)
        break
      case 'table':
        this.table(block)
        break
    }
  }

  protected heading(text: string, tag?: string) {
    this.ensure(40)
    this.style(11, 'bold', TEXT)
    this.pdf.text(pdfText(text), MARGIN, this.y)
    if (tag) {
      this.style(9, 'bold', TEXT)
      this.pdf.text(pdfText(tag), PAGE_WIDTH - MARGIN, this.y, {
        align: 'right',
      })
    }
    this.y += 8
  }

  private paragraph(text: string, muted: boolean) {
    this.style(9, 'normal', muted ? MUTED : TEXT)
    for (const line of this.lines(text, WIDTH)) {
      this.ensure(12)
      this.style(9, 'normal', muted ? MUTED : TEXT)
      this.y += 11.5
      this.pdf.text(line, MARGIN, this.y)
    }
  }

  private pairs(block: Extract<SharedBlock, { kind: 'pairs' }>) {
    if (block.title) {
      this.heading(block.title)
    }
    for (const row of block.rows) {
      const value = this.lines(row.value, WIDTH * 0.62)
      const height = Math.max(value.length * 12, 12) + 8
      this.ensure(height)
      this.pdf.setDrawColor(...LINE)
      this.pdf.line(MARGIN, this.y, PAGE_WIDTH - MARGIN, this.y)
      this.style(8.5, 'bold', MUTED)
      this.pdf.text(pdfText(row.label), MARGIN, this.y + 13)
      this.style(10, 'bold', TEXT)
      this.pdf.text(value, MARGIN + WIDTH * 0.38, this.y + 13)
      this.y += height
    }
  }

  private table(block: Extract<SharedBlock, { kind: 'table' }>) {
    if (block.title) {
      this.heading(block.title, block.tag)
    }
    const xs = columnStarts(block.columns)
    const header = () => {
      if (!block.header) {
        return
      }
      this.style(8, 'bold', MUTED)
      const cells = block.header.map((text, c) =>
        this.cell(text, block.columns[c], 'header'),
      )
      this.y += 10
      block.columns.forEach((column, c) => {
        this.drawCell(cells[c] ?? [], column, xs[c] ?? 0, this.y, 'header')
      })
      this.y += Math.max(...cells.map((lines) => lines.length)) * 10 + 2
    }
    header()
    for (const row of block.rows) {
      const cells = row.map((text, c) =>
        this.cell(text, block.columns[c], cellKind(block.columns[c])),
      )
      const height = Math.max(...cells.map((lines) => lines.length)) * 12 + 10
      if (this.ensure(height + 4)) {
        header()
      }
      this.pdf.setDrawColor(...LINE)
      this.pdf.line(MARGIN, this.y, PAGE_WIDTH - MARGIN, this.y)
      block.columns.forEach((column, c) => {
        this.drawCell(
          cells[c] ?? [],
          column,
          xs[c] ?? 0,
          this.y + 14,
          cellKind(column),
        )
      })
      this.y += height
    }
  }

  /**
   * A cell's wrapped lines, each measured in the style it is drawn in and
   * with the part of the text (between line breaks) it comes from.
   */
  private cell(
    text: string,
    column: PdfColumn | undefined,
    kind: CellKind,
  ): CellLine[] {
    const width = (column?.width ?? 0.2) * WIDTH - 8
    return text.split('\n').flatMap((part, p) => {
      this.cellStyle(kind, p)
      return this.lines(part, width).map((line) => ({ text: line, part: p }))
    })
  }

  /** The header small and muted, a stacked cell's first part bold and the
   * rest small and muted, a plain cell bold. */
  private cellStyle(kind: CellKind, part: number) {
    if (kind === 'header') {
      this.style(8, 'bold', MUTED)
    } else if (kind === 'stacked' && part > 0) {
      this.style(8.5, 'normal', MUTED)
    } else {
      this.style(10, 'bold', TEXT)
    }
  }

  private drawCell(
    lines: CellLine[],
    column: PdfColumn,
    x: number,
    y: number,
    kind: CellKind,
  ) {
    const at = column.align === 'right' ? x + column.width * WIDTH - 8 : x
    lines.forEach((line, i) => {
      this.cellStyle(kind, line.part)
      this.pdf.text(line.text, at, y + i * 12, { align: column.align })
    })
  }
}
