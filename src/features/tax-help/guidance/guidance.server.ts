// The saved guidance, for server code only: the text is about 85 kB, which the
// browser never needs (the page gets the documents' names and addresses and the
// date through its loader).
import {
  CATALOGUE,
  GUIDANCE_DOCUMENTS,
  type GuidanceSection,
  type GuidanceText,
} from './catalogue'
import text from './text.json'

export const guidance: GuidanceText = text as GuidanceText

/** A section with what the model and the answer's checks need. */
export interface SectionWithText extends GuidanceSection {
  id: string
  /** The document's name. */
  documentName: string
}

/** The section the catalogue names, or undefined when the text has none. */
export function guidanceSection(
  id: string,
  source: GuidanceText = guidance,
): SectionWithText | undefined {
  const section = source.sections[id]
  const entry = CATALOGUE.find((candidate) => candidate.id === id)
  if (section === undefined || entry === undefined) {
    return undefined
  }
  return {
    ...section,
    id,
    documentName:
      GUIDANCE_DOCUMENTS.find(
        ({ id: document }) => document === section.document,
      )?.name ?? '',
  }
}

/**
 * The sections the answering model gets: the ones always included first, then
 * the picked ones, each once and in the catalogue (a picked id that isn't in
 * it is left out).
 */
export function sectionsToSend(
  picked: readonly string[],
  source: GuidanceText = guidance,
): SectionWithText[] {
  const ids = [
    ...CATALOGUE.filter(({ always }) => always).map(({ id }) => id),
    ...picked,
  ]
  return [...new Set(ids)].flatMap((id) => guidanceSection(id, source) ?? [])
}
