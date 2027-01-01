// The terms of sale and the withdrawal instructions as an email's text, taken
// from the terms of use (features/privacy/content), so that what the buyer
// accepted and what the confirmation has can't differ (openspec:
// plus-subscription, "The terms of sale"). The withdrawal form is left out:
// the confirmation has its own, filled in.
import { legalDocument } from '#/features/privacy/content'
import type { Part, Section } from '#/features/privacy/content/types'
import { sellerDetails, type Seller } from '#/lib/seller'
import { supportAddress } from '#/lib/support'
import type { Locale } from '#/paraglide/runtime.js'
import type { EmailSection } from '#/server/email/layout'

interface Options {
  locale: Locale
  /** The app's origin, for links within the app. */
  appUrl: string
  seller: Seller
}

const bare = (address: string) =>
  address.replace(/^https?:\/\//, '').replace(/^www\.|\/$/g, '')

/** A link as its text and address, or the address alone when they say the same. */
function linkText(text: string, href: string, appUrl: string): string {
  if (href.startsWith('#')) {
    return text
  }
  const url = new URL(href, appUrl).href
  return bare(url) === bare(text) ? url : `${text}, ${url}`
}

function partText(part: Part, { locale, appUrl, seller }: Options): string {
  if (typeof part === 'string') {
    return part
  }
  switch (part.kind) {
    case 'strong':
    case 'em':
      return part.text
    case 'link':
      return linkText(part.text, part.href, appUrl)
    case 'seller':
      return sellerDetails(seller, locale)
    case 'support':
      return supportAddress(locale)
  }
}

function emailSection(section: Section, options: Options): EmailSection {
  const text = (parts: Part[]) =>
    parts.map((part) => partText(part, options)).join('')
  return {
    heading: section.heading,
    paragraphs: section.blocks.flatMap((block) =>
      block.kind === 'paragraph' ? [text(block.parts)] : [],
    ),
    items: section.blocks.flatMap((block) =>
      block.kind === 'list'
        ? block.items.map((item) => ({ text: text(item) }))
        : [],
    ),
  }
}

/** The sections `myyntiehdot` and `peruuttaminen` of the terms of use. */
export function saleTermsSections(options: Options): EmailSection[] {
  return legalDocument('terms', options.locale)
    .sections.filter((section) => section.id !== undefined)
    .map((section) => emailSection(section, options))
}
