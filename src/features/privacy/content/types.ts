// The legal texts are content, not messages (openspec: privacy, design):
// one typed document per kind and language, rendered by LegalDocumentView.
// Links are parts, never HTML strings.

/** A piece of running text. */
export type Part =
  | string
  | { kind: 'strong'; text: string }
  | { kind: 'em'; text: string }
  | { kind: 'link'; href: string; text: string }
  /** The support address of the reader's language, as a mailto: link. */
  | { kind: 'support' }
  /** The seller's details (lib/seller.ts), without the support address. */
  | { kind: 'seller' }

export type Block =
  | { kind: 'paragraph'; parts: Part[] }
  | { kind: 'list'; items: Part[][] }
  /** The model withdrawal form, with the seller and the service filled in. */
  | { kind: 'withdrawal-form' }

export interface Section {
  /** An anchor on the page, the same in every language. */
  id?: string
  heading: string
  blocks: Block[]
}

export interface LegalDocument {
  title: string
  /** Under the date line: what the text is and which language is the original. */
  intro: Part[]
  sections: Section[]
}

export type LegalKind = 'privacy' | 'terms'

export const strong = (text: string): Part => ({ kind: 'strong', text })
export const em = (text: string): Part => ({ kind: 'em', text })
export const link = (text: string, href: string): Part => ({
  kind: 'link',
  href,
  text,
})
export const support: Part = { kind: 'support' }
export const seller: Part = { kind: 'seller' }
export const withdrawalFormBlock: Block = { kind: 'withdrawal-form' }
export const p = (...parts: Part[]): Block => ({ kind: 'paragraph', parts })
export const ul = (...items: Part[][]): Block => ({ kind: 'list', items })
