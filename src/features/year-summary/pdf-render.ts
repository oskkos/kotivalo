// Draws the year summary PDF's document model on A4 with jsPDF (openspec:
// year-summary, design decisions 1, 4 and 6). The drawing it shares with the
// other PDFs is in #/components/pdf/sheet; this file has the year summary's
// own layout: the head of a flat's sheet and the notes. The browser loads it
// only when the PDF is asked for.
import {
  MARGIN,
  MUTED,
  PAGE_WIDTH,
  Sheet,
  TEXT,
  WIDTH,
  loadLogoOf,
  type RenderOptions,
} from '#/components/pdf/sheet'
import { pdfText } from '#/components/pdf/pdf-text'
import {
  pdfDocument,
  type PdfBlock,
  type PdfDocument,
  type PdfPage,
} from './pdf-document'
import type { YearSummaryPdfView } from './view'

export type { RenderOptions }

/** One pass of drawing: pages and where each logical page starts. */
class Painter extends Sheet {
  /** The physical page each logical page starts on. */
  readonly firstPages: Record<string, number> = {}
  private page: PdfPage | undefined

  constructor(
    private readonly document: PdfDocument,
    logo: Uint8Array | null,
    compress: boolean,
  ) {
    super(logo, compress)
  }

  paint(): void {
    this.document.pages.forEach((page, i) => {
      if (i > 0) {
        this.pdf.addPage()
      }
      this.page = page
      this.firstPages[page.id] = this.pdf.getNumberOfPages()
      this.startPage(page, i === 0)
      for (const block of page.blocks) {
        this.yearBlock(block)
      }
    })
    this.footers((n, pages) => this.document.footer(n, pages))
  }

  protected continuePage() {
    if (this.page) {
      this.startPage(this.page, false)
    }
  }

  private startPage(page: PdfPage, cover: boolean) {
    this.y = MARGIN
    this.drawLogo(cover ? 32 : 24)
    if (page.aside) {
      this.style(9, 'normal', MUTED)
      this.pdf.text(pdfText(page.aside), PAGE_WIDTH - MARGIN, MARGIN + 10, {
        align: 'right',
      })
    }
    this.style(9, 'bold', MUTED)
    this.pdf.text(pdfText(page.kicker), MARGIN, this.y)
    this.y += 20
    this.style(cover ? 22 : 18, 'bold', TEXT)
    this.pdf.text(this.lines(page.title, WIDTH), MARGIN, this.y)
    this.y += cover ? 22 : 18
    if (this.document.band) {
      this.band(this.document.band)
    }
  }

  private yearBlock(block: PdfBlock) {
    if (block.kind === 'notes') {
      this.y += 12
      this.notes(block)
    } else {
      this.block(block)
    }
  }

  private notes(block: Extract<PdfBlock, { kind: 'notes' }>) {
    this.heading(block.title)
    for (const item of block.items) {
      const title = this.lines(item.title, WIDTH)
      const text = this.lines(item.text, WIDTH)
      this.ensure(title.length * 12 + text.length * 11 + 10)
      this.y += 10
      this.style(10, 'bold', TEXT)
      this.pdf.text(title, MARGIN, this.y)
      this.y += (title.length - 1) * 12 + 11
      this.style(9, 'normal', MUTED)
      this.pdf.text(text, MARGIN, this.y)
      this.y += (text.length - 1) * 11
    }
    this.y += 8
  }
}

/**
 * The year summary as a PDF. It lays the document out once to learn where each
 * flat's pages start, so the cover's page numbers follow a flat that runs over
 * a sheet, then draws it again with them.
 */
export async function renderYearSummaryPdf(
  view: YearSummaryPdfView,
  now: Date,
  options: RenderOptions = {},
): Promise<Blob> {
  const logo = await loadLogoOf(options)
  const compress = options.compress ?? true
  const measure = new Painter(pdfDocument(view, now), logo, compress)
  measure.paint()
  const painter = new Painter(
    pdfDocument(view, now, measure.firstPages),
    logo,
    compress,
  )
  painter.paint()
  return new Blob([painter.pdf.output('arraybuffer')], {
    type: 'application/pdf',
  })
}
