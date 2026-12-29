// Draws a rent invoice's document model on A4 with
// jsPDF, on the shared sheet (#/components/pdf/sheet). The browser loads it
// only when a PDF is asked for. The barcode is drawn as filled rectangles in
// pure black, from the Code 128 widths: 0.3 mm a module, 12 mm high, centred,
// with the guide's 20 mm quiet zones on both sides, in the credit transfer
// part at the foot of every page (openspec: rent-invoices; the change's design,
// decision 4).
import {
  LINE,
  MARGIN,
  MUTED,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  Sheet,
  TEXT,
  WIDTH,
  loadLogoOf,
  type RenderOptions,
} from '#/components/pdf/sheet'
import { pdfText } from '#/components/pdf/pdf-text'
import {
  fittingPayer,
  type RentPdf,
  type RentPdfBlock,
  type SlipBlock,
  type SlipField,
} from './document'

const PT_PER_MM = 72 / 25.4
const MODULE = 0.3 * PT_PER_MM
const BARCODE_HEIGHT = 12 * PT_PER_MM
/** The credit transfer part: about 95 mm high, ending above the footer. */
const SLIP_HEIGHT = 95 * PT_PER_MM
const SLIP_TOP = PAGE_HEIGHT - 42 - SLIP_HEIGHT
const GAP = 8

class RentPainter extends Sheet {
  private title = ''

  constructor(
    private readonly document: RentPdf,
    logo: Uint8Array | null,
    compress: boolean,
  ) {
    super(logo, compress)
    // The content stops above the credit transfer part, whatever it holds.
    this.bottom = SLIP_TOP - GAP
  }

  paint(): void {
    this.document.pages.forEach((page, i) => {
      if (i > 0) {
        this.pdf.addPage()
      }
      this.title = page.title
      this.startPage(true)
      for (const block of page.blocks) {
        this.rentBlock(block)
      }
    })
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
    this.pdf.text(this.lines(this.title, WIDTH), MARGIN, this.y + 6)
    this.y += first ? 22 : 16
  }

  private rentBlock(block: RentPdfBlock) {
    if (block.kind === 'slip') {
      this.slip(block)
    } else {
      this.block(block)
    }
  }

  /** A box with a small label and its value, in the slip's grid. */
  private box(
    x: number,
    y: number,
    width: number,
    height: number,
    field: SlipField,
  ) {
    this.pdf.setDrawColor(...LINE)
    this.pdf.rect(x, y, width, height)
    this.style(7, 'bold', MUTED)
    this.pdf.text(pdfText(field.label), x + 4, y + 9)
    this.style(9.5, 'bold', TEXT)
    this.pdf.text(this.lines(field.value, width - 8), x + 4, y + 21)
  }

  /**
   * The credit transfer part, fixed to the foot of the sheet: a dashed line,
   * labelled boxes, and the bank barcode at the bottom with its quiet zones
   * and the virtual barcode's digits on one line below it.
   */
  private slip(slip: SlipBlock) {
    const top = SLIP_TOP
    this.pdf.setDrawColor(...MUTED)
    this.pdf.setLineDashPattern([4, 3], 0)
    this.pdf.line(MARGIN, top, PAGE_WIDTH - MARGIN, top)
    this.pdf.setLineDashPattern([], 0)
    const gutter = 8
    const right = WIDTH * 0.4
    const left = WIDTH - right - gutter
    const rightX = MARGIN + left + gutter
    const y = top + 12
    this.box(MARGIN, y, left, 30, slip.account)
    this.box(MARGIN, y + 36, left, 30, slip.payee)
    this.box(MARGIN, y + 72, left, 54, {
      label: slip.payer.label,
      value: fittingPayer(slip, left - 8, (text) => {
        this.style(9.5, 'bold', TEXT)
        return this.pdf.getTextWidth(pdfText(text))
      }),
    })
    this.box(rightX, y, right, 30, slip.reference)
    this.box(rightX, y + 36, right / 2 - 3, 30, slip.due)
    this.box(rightX + right / 2 + 3, y + 36, right / 2 - 3, 30, slip.amount)
    if (slip.barcode) {
      const y = top + SLIP_HEIGHT - BARCODE_HEIGHT - 26
      this.barcode(slip.barcode.widths, y)
      this.style(7.5, 'normal', TEXT)
      this.pdf.setFont('courier', 'normal')
      this.pdf.text(
        slip.barcode.digits,
        PAGE_WIDTH / 2,
        y + BARCODE_HEIGHT + 11,
        {
          align: 'center',
        },
      )
    }
  }

  private barcode(widths: number[], y: number) {
    const total = widths.reduce((sum, width) => sum + width, 0) * MODULE
    let x = (PAGE_WIDTH - total) / 2
    this.pdf.setFillColor(0, 0, 0)
    widths.forEach((width, i) => {
      if (i % 2 === 0) {
        this.pdf.rect(x, y, width * MODULE, BARCODE_HEIGHT, 'F')
      }
      x += width * MODULE
    })
  }
}

/** The rent invoice as a PDF. */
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
