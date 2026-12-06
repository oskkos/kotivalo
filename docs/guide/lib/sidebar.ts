// The guide's sidebar, by topic, in the order of the front page's list.
// Starlight can't autogenerate the root folder, so every page is listed here;
// lib/sidebar.test.ts checks that the list and the pages match.

export interface Translated {
  fi: string
  sv: string
  en: string
}

export interface SidebarGroup {
  label: Translated
  items: string[]
}

/**
 * The site title in each language: Starlight's `title`, keyed by each
 * locale's `lang`, shown in the header and the browser tab.
 */
export const SITE_TITLE: Translated = {
  fi: 'Kotivalo – Käyttöohje',
  sv: 'Kotivalo – Bruksanvisning',
  en: 'Kotivalo – User guide',
}

/** The front page's sidebar label in each language. */
export const FRONT_PAGE_LABEL: Translated = {
  fi: 'Etusivu',
  sv: 'Startsida',
  en: 'Home',
}

export const SIDEBAR: SidebarGroup[] = [
  {
    label: { fi: 'Yleistä', sv: 'Allmänt', en: 'General' },
    items: ['index', 'aloitus', 'tietosuoja'],
  },
  {
    label: { fi: 'Asunnot', sv: 'Bostäder', en: 'Flats' },
    items: ['asunnot', 'jakaminen', 'omistusosuudet'],
  },
  {
    label: {
      fi: 'Kulut ja paperit',
      sv: 'Kostnader och papper',
      en: 'Costs and papers',
    },
    items: ['vastikkeet', 'kayttomaksut', 'tulot-ja-menot', 'dokumentit'],
  },
  {
    label: { fi: 'Vuokralaiset', sv: 'Hyresgäster', en: 'Tenants' },
    items: [
      'vuokralainen',
      'vuokrasuhteen-paattyminen',
      'vakuus',
      'vuokranmaksut',
    ],
  },
  {
    label: { fi: 'Verot', sv: 'Skatter', en: 'Taxes' },
    items: ['vuosiyhteenveto', 'lomake-7h'],
  },
]

function translations({ sv, en }: Translated) {
  return { sv, en }
}

/**
 * Starlight's sidebar config. The front page is the root slug, labelled
 * Etusivu rather than with its title; the other pages use their titles. The
 * groups' and the front page's labels have Swedish and English
 * `translations`.
 */
export function starlightSidebar() {
  return SIDEBAR.map((group) => ({
    label: group.label.fi,
    translations: translations(group.label),
    items: group.items.map((slug) =>
      slug === 'index'
        ? {
            slug: '',
            label: FRONT_PAGE_LABEL.fi,
            translations: translations(FRONT_PAGE_LABEL),
          }
        : slug,
    ),
  }))
}
