import type { Locale } from '#/paraglide/runtime.js'
import { privacyEn } from './privacy.en'
import { privacyFi } from './privacy.fi'
import { privacySv } from './privacy.sv'
import { termsEn } from './terms.en'
import { termsFi } from './terms.fi'
import { termsSv } from './terms.sv'
import type { LegalDocument, LegalKind } from './types'

const DOCUMENTS: Record<LegalKind, Record<Locale, LegalDocument>> = {
  privacy: { fi: privacyFi, sv: privacySv, en: privacyEn },
  terms: { fi: termsFi, sv: termsSv, en: termsEn },
}

/** The text of a legal document in a language. */
export function legalDocument(kind: LegalKind, locale: Locale): LegalDocument {
  return DOCUMENTS[kind][locale]
}

/** Every document in every language, for the test that compares them. */
export function allDocuments(): [LegalKind, Locale, LegalDocument][] {
  return (['privacy', 'terms'] as const).flatMap((kind) =>
    (['fi', 'sv', 'en'] as const).map(
      (locale): [LegalKind, Locale, LegalDocument] => [
        kind,
        locale,
        DOCUMENTS[kind][locale],
      ],
    ),
  )
}
