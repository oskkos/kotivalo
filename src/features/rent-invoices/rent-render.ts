// Draws a rent invoice's or payment schedule's document model on A4 with
// jsPDF, on the shared sheet (#/components/pdf/sheet). The browser loads it
// only when a PDF is asked for. The barcode is drawn as filled rectangles in
// pure black, from the Code 128 widths: 0.3 mm a module, 12 mm high, centred,
// with the guide's 20 mm quiet zones on both sides (openspec: rent-invoices;
// the change's design, decision 3).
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
import type { RentPdf, RentPdfBlock } from './document'

const PT_PER_MM = 72 / 25.4
const MODULE = 0.3 * PT_PER_MM
const BARCODE_HEIGHT = 12 * PT_PER_MM

class RentPainter extends Sheet {
  constructor(
    private readonly document: RentPdf,
    logo: Uint8Array | null,
    compress: boolean,
  ) {
    super(logo, compress)
  }

  paint(): void {
    this.startPage(true)
    for (const block of this.document.blocks) {
      this.rentBlock(block)
    }
    this.footers(this.document.footer)
  }

  protected continuePage() {
    this.startPage(false)
  }

  private startPage(first: boolean) {
    this.y = MARGIN
    this.drawLogo(first ? 32 : 24)
    this.style(9, 'normal', MUTED)
    this.pdf.text(
      pdfText(this.document.made),
      PAGE_WIDTH - MARGIN,
      MARGIN + 10,
      {
        align: 'right',
      },
    )
    this.style(first ? 22 : 16, 'bold', TEXT)
    this.pdf.text(this.lines(this.document.title, WIDTH), MARGIN, this.y + 6)
    this.y += first ? 22 : 16
  }

  private rentBlock(block: RentPdfBlock) {
    if (block.kind !== 'barcode') {
      this.block(block)
      return
    }
    const total = block.widths.reduce((sum, width) => sum + width, 0) * MODULE
    this.y += 24
    this.ensure(BARCODE_HEIGHT + 8)
    let x = (PAGE_WIDTH - total) / 2
    this.pdf.setFillColor(0, 0, 0)
    block.widths.forEach((width, i) => {
      if (i % 2 === 0) {
        this.pdf.rect(x, this.y, width * MODULE, BARCODE_HEIGHT, 'F')
      }
      x += width * MODULE
    })
    this.y += BARCODE_HEIGHT
  }
}

/** The rent invoice or the payment schedule as a PDF. */
export async function renderRentPdf(
  document: RentPdf,
  options: RenderOptions = {},
): Promise<Blob> {
  const logo = await loadLogoOf(options)
  const painter = new RentPainter(document, logo, options.compress ?? true)
  painter.paint()
  return new Blob([painter.pdf.output('arraybuffer')], {
    type: 'application/pdf',
  })
}
