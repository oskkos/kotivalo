// The housing company line on the flat details page's header card: the
// details that are filled in, joined with " · " (openspec: properties,
// "Housing company details of a flat").
import { m } from '#/paraglide/messages.js'
import type { PropertyDetails } from './property'

type Details = Pick<
  PropertyDetails,
  'housingCompanyName' | 'apartmentNumber' | 'businessId'
>

/**
 * The line's parts. The apartment number and the Business ID are kept on
 * one line each (`keepTogether`), so that "Y-tunnus" doesn't break at its
 * hyphen; the company's name may wrap.
 */
export function housingCompanyParts(
  details: Details,
): { text: string; keepTogether: boolean }[] {
  const parts: { text: string; keepTogether: boolean }[] = []
  if (details.housingCompanyName) {
    parts.push({ text: details.housingCompanyName, keepTogether: false })
  }
  if (details.apartmentNumber) {
    parts.push({
      text: m.property_apartment_line({ number: details.apartmentNumber }),
      keepTogether: true,
    })
  }
  if (details.businessId) {
    parts.push({
      text: m.property_business_id_line({ id: details.businessId }),
      keepTogether: true,
    })
  }
  return parts
}

/** Empty when the flat has none of the three details. */
export function housingCompanyLine(details: Details): string {
  return housingCompanyParts(details)
    .map((part) => part.text)
    .join(' · ')
}
