// The guide's sidebar, by topic, in the order of the front page's list.
// Starlight can't autogenerate the root folder, so every page is listed here;
// lib/sidebar.test.ts checks that the list and the pages match.

export interface SidebarGroup {
  label: string
  items: string[]
}

export const SIDEBAR: SidebarGroup[] = [
  { label: 'Yleistä', items: ['index', 'aloitus', 'tietosuoja'] },
  { label: 'Asunnot', items: ['asunnot', 'jakaminen', 'omistusosuudet'] },
  {
    label: 'Kulut ja paperit',
    items: ['vastikkeet', 'kayttomaksut', 'tulot-ja-menot', 'dokumentit'],
  },
  {
    label: 'Vuokralaiset',
    items: [
      'vuokralainen',
      'vuokrasuhteen-paattyminen',
      'vakuus',
      'vuokranmaksut',
    ],
  },
  { label: 'Verot', items: ['vuosiyhteenveto', 'lomake-7h'] },
]

/**
 * Starlight's sidebar config. The front page is the root slug, labelled
 * Etusivu rather than with its title; the other pages use their titles.
 */
export function starlightSidebar() {
  return SIDEBAR.map((group) => ({
    label: group.label,
    items: group.items.map((slug) =>
      slug === 'index' ? { slug: '', label: 'Etusivu' } : slug,
    ),
  }))
}
