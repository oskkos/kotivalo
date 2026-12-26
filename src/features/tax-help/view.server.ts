// What the tax help page loads (openspec: tax-help, "The tax help page"): the
// documents the answers come from, when they were read, and the sections the
// ready questions quote. The guidance's text stays on the server.
import { READY_QUOTES } from './content/ready'
import { GUIDANCE_DOCUMENTS } from './guidance/catalogue'
import { guidance, guidanceSection } from './guidance/guidance.server'

export interface TaxHelpView {
  /** The user themselves has Kotivalo Plus: they may ask their own questions. */
  plus: boolean
  documents: { id: string; name: string; url: string }[]
  /** ISO date the guidance was read. */
  readOn: string
  /** The sections the ready questions quote, by section id. */
  sections: Partial<
    Record<string, { heading: string; url: string; document: string }>
  >
  /** The main guidance, which the answers without a quote link to. */
  guidanceUrl: string
}

export function taxHelpView(plus: boolean): TaxHelpView {
  const sections: TaxHelpView['sections'] = {}
  for (const quotes of Object.values(READY_QUOTES)) {
    for (const { id } of quotes) {
      const sectionId = id.split('.')[0] ?? ''
      const section = guidanceSection(sectionId)
      if (section !== undefined) {
        sections[sectionId] = {
          heading: section.heading,
          url: section.url,
          document: section.documentName,
        }
      }
    }
  }
  return {
    plus,
    documents: GUIDANCE_DOCUMENTS.map(({ id, name, url }) => ({
      id,
      name,
      url,
    })),
    guidanceUrl:
      GUIDANCE_DOCUMENTS.find(({ id }) => id === 'rental-income')?.url ?? '',
    readOn: guidance.readOn,
    sections,
  }
}
