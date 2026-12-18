// What the PDFs' document models share: the blocks every document is made of.
// Types only, so a pure document model can use them without the PDF library.

/** A table column; `stacked` draws the lines after the first one muted. */
export interface PdfColumn {
  align: 'left' | 'right'
  /** Share of the table's width. */
  width: number
  stacked?: boolean
}

/** The blocks every document is made of. */
export type SharedBlock =
  | { kind: 'pairs'; title?: string; rows: { label: string; value: string }[] }
  | {
      kind: 'table'
      title?: string
      /** Shown at the right of the title. */
      tag?: string
      columns: PdfColumn[]
      header?: string[]
      /** A cell may have several lines, told apart by a line break. */
      rows: string[][]
    }
  | { kind: 'paragraph'; text: string; muted?: boolean }
