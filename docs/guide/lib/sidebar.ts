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

/**
 * The app's address in each language, linked from the header on every page.
 * The app opens in Finnish until a language is chosen, so the others say it.
 */
export const APP_URL: Translated = {
  fi: 'https://kotivalo.app/',
  sv: 'https://kotivalo.app/?language=sv',
  en: 'https://kotivalo.app/?language=en',
}

/** The header link to the app in each language. */
export const APP_LINK_LABEL: Translated = {
  fi: 'Avaa Kotivalo',
  sv: 'Öppna Kotivalo',
  en: 'Open Kotivalo',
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
    items: [
      'index',
      'aloitus',
      'asenna-kotivalo',
      'kotivalo-plus',
      'kotivalo-plussan-ostaminen',
      'muistutukset',
      'tietosuoja',
    ],
  },
  {
    label: { fi: 'Asunnot', sv: 'Bostäder', en: 'Flats' },
    items: [
      'asunnot',
      'jakaminen',
      'omistusosuudet',
      'muutoshistoria',
      'tilasto',
    ],
  },
  {
    label: {
      fi: 'Kulut ja paperit',
      sv: 'Kostnader och papper',
      en: 'Costs and papers',
    },
    items: [
      'vastikkeet',
      'kayttomaksut',
      'tulot-ja-menot',
      'tulot-ja-kulut-kuukausittain',
      'dokumentit',
    ],
  },
  {
    label: { fi: 'Vuokralaiset', sv: 'Hyresgäster', en: 'Tenants' },
    items: [
      'vuokralainen',
      'vuokrankorotus',
      'vuokrasuhteen-paattyminen',
      'vakuus',
      'vuokranmaksut',
      'vuokralasku',
    ],
  },
  {
    label: { fi: 'Verot', sv: 'Skatter', en: 'Taxes' },
    items: ['vuosiyhteenveto', 'lomake-7h', 'kysy-verotuksesta'],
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

/** The guide's languages: Finnish at the root, Swedish and English beside. */
export const LOCALES = {
  root: { label: 'Suomi', lang: 'fi' },
  sv: { label: 'Svenska', lang: 'sv' },
  en: { label: 'English', lang: 'en' },
} as const

/**
 * The part of Starlight's config that depends on the language: the site
 * title by each locale's `lang`, the locales and the sidebar.
 */
export function starlightLanguageOptions() {
  return {
    title: { ...SITE_TITLE },
    defaultLocale: 'root',
    locales: LOCALES,
    sidebar: starlightSidebar(),
  }
}
