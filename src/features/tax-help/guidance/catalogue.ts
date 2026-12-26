// The Tax Administration's guidance that the tax help answers from
// (openspec: tax-help, design.md decisions 1 and 3). The text itself is in
// `text.json`, written by `pnpm tax-guidance`; this file says which sections
// are used, how to find each one on its page and what the picker reads.

export type GuidanceDocumentId =
  'rental-income' | 'form-7h' | 'below-market' | 'rental-overview'

export interface GuidanceDocument {
  id: GuidanceDocumentId
  name: string
  url: string
}

export const GUIDANCE_DOCUMENTS: readonly GuidanceDocument[] = [
  {
    id: 'rental-income',
    name: 'Vuokratulojen verotus',
    url: 'https://www.vero.fi/syventavat-vero-ohjeet/ohje-hakusivu/49336/vuokratulojen-verotus8/',
  },
  {
    id: 'form-7h',
    name: '7H-lomakkeen täyttöohje',
    url: 'https://www.vero.fi/tietoa-verohallinnosta/yhteystiedot-ja-asiointi/lomakkeet/tayttoohjeet/7h-vuokratulot--osakehuoneistot-t%C3%A4ytt%C3%B6ohje/',
  },
  {
    id: 'below-market',
    name: 'Asunnon vuokraaminen alihintaan',
    url: 'https://www.vero.fi/henkiloasiakkaat/omaisuus/vuokratulot/asunnon-vuokraaminen-alihintaan/',
  },
  {
    id: 'rental-overview',
    name: 'Vuokratulot',
    url: 'https://www.vero.fi/henkiloasiakkaat/omaisuus/vuokratulot/',
  },
]

/** One section of the saved guidance, as `pnpm tax-guidance` wrote it. */
export interface GuidanceSection {
  document: GuidanceDocumentId
  heading: string
  /** The page's address, with the section's anchor when it has one. */
  url: string
  /** The sentences; a sentence's number is its place in the list, from 1. */
  sentences: string[]
}

/** `guidance/text.json`. */
export interface GuidanceText {
  /** ISO date the pages were read. */
  readOn: string
  sections: Partial<Record<string, GuidanceSection>>
}

export interface CatalogueSection {
  /** Opaque and stable: the picker returns it and a ready answer cites it. */
  id: string
  document: GuidanceDocumentId
  /** The section's heading as the page has it, whitespace normalised. */
  heading: string
  /** What the picker reads to decide whether the section is needed. */
  description: string
  /** Part of every answer, whatever the picker chose (decision 3). */
  always?: true
  /** Only this many sentences from the start of the section are used. */
  firstSentences?: number
  /** The page's own menu repeats the heading further down: take the first one. */
  firstHeading?: true
}

export const CATALOGUE: readonly CatalogueSection[] = [
  {
    id: 'K3',
    document: 'rental-income',
    heading: '2.1.1 Vuokratulon peruste ja laatu',
    description: 'mikä on vuokratuloa, asumiskorvaus',
  },
  {
    id: 'K4',
    document: 'rental-income',
    heading: '2.1.2 Vuokratulon verovuosi',
    description:
      'minkä vuoden tuloa vuokra on, etukäteen tai myöhässä maksettu vuokra, vuokralaisen tekemä remontti',
  },
  {
    id: 'K5',
    document: 'rental-income',
    heading: '2.1.3 Vuokravakuus',
    description: 'vuokravakuus, takuuvuokra, vahingot, maksamaton vuokra',
  },
  {
    id: 'K6',
    document: 'rental-income',
    heading: '2.2 Verovelvollinen',
    description:
      'kenen tuloa vuokra on, yhteisomistus, puolisot, kuolinpesä, leski, alivuokraus',
  },
  {
    id: 'K7',
    document: 'rental-income',
    heading: '2.3.1 Henkilökohtainen tulolähde',
    description: 'pääomatulo',
  },
  {
    id: 'K10',
    document: 'rental-income',
    heading: '3.1 Yleistä',
    description:
      'mitkä menot saa vähentää, milloin vuokraustoiminta alkaa ja päättyy, tyhjät kuukaudet, yhteisomistajien menot, elantomenot',
    always: true,
  },
  {
    id: 'K11',
    document: 'rental-income',
    heading:
      '3.2 Rakennuksen, kiinteistön tai osakehuoneiston osittainen vuokraaminen',
    description: 'huoneen tai asunnon osan vuokraaminen, menojen jako',
  },
  {
    id: 'K12',
    document: 'rental-income',
    heading: '3.3 Tavanomaiset vuokraustoiminnan menot',
    description:
      'luettelo vähennyksistä: vastikkeet, vesi, vakuutus, välityspalkkio, perintä ja häätökulut, lainan järjestelykulut, takaisinmaksuturva, palkat puolisolle tai lapselle',
    always: true,
  },
  {
    id: 'K13',
    document: 'rental-income',
    heading: '3.4 Matkakustannukset',
    description: 'matkat, kilometrit, yhtiökokous, majoitus',
  },
  {
    id: 'K14',
    document: 'rental-income',
    heading: '3.5 Kalusteet ja kodinkoneet',
    description:
      'kalusteet ja kodinkoneet, jääkaappi, pesukone, 1 200 euron raja, 25 % poisto',
  },
  {
    id: 'K15',
    document: 'rental-income',
    heading: '3.6 Kalustettu asunto (kalustevähennys)',
    description: 'kalustettu asunto, kalustevähennys 40 tai 60 €/kk',
  },
  {
    id: 'K16',
    document: 'rental-income',
    heading: '3.7.1 Vuosikorjaus ja perusparannus',
    description: 'remontti: vuosikorjaus vai perusparannus, oma työ',
  },
  {
    id: 'K17',
    document: 'rental-income',
    heading: '3.7.2 Osakehuoneiston perusparannusmenot - tasapoisto',
    description:
      'osakehuoneiston perusparannus, tasapoisto 10 vuotta, parvekelasit',
  },
  {
    id: 'K18',
    document: 'rental-income',
    heading: '3.7.3 Korjausmenot asunnon tai rakennuksen hankinnan yhteydessä',
    description:
      'remontti heti oston jälkeen ennen ensimmäistä vuokralaista, hankintameno',
  },
  {
    id: 'K19',
    document: 'rental-income',
    heading: '3.7.4 Oman käytön vaikutus korjausmenojen vähentämiseen',
    description:
      'remontti kun asunto siirtyy omaan käyttöön tai omasta käytöstä vuokralle, kotitalousvähennys',
  },
  {
    id: 'K20',
    document: 'rental-income',
    heading:
      '3.7.5 Verovapaan vakuutuskorvauksen tai avustuksen vaikutus korjausmenojen vähentämiseen',
    description: 'vakuutuskorvaus tai avustus ja korjausmenot',
  },
  {
    id: 'K21',
    document: 'rental-income',
    heading: '3.8 Vastikkeet',
    description:
      'hoitovastike, rahoitusvastike, pääomavastike, tuloutettu vai rahastoitu, lainaosuus, tontinvuokra, rakennusliikkeen maksamat vastikkeet, vastikkeet remontin tai tyhjän ajan',
  },
  {
    // Only the sentences saying that shares can't be depreciated; the rest is
    // about buildings, which a flat in a housing company isn't.
    id: 'K23',
    document: 'rental-income',
    heading: '3.9.2 Poiston määrä ja edellytykset',
    description: 'poisto asunnon ostohinnasta: osakkeista ei voi tehdä poistoa',
    firstSentences: 2,
  },
  {
    id: 'K29',
    document: 'rental-income',
    heading: '3.11 Korkomenot',
    description: 'lainan korot',
  },
  {
    id: 'K30',
    document: 'rental-income',
    heading: '3.12 Vuokraustoiminnan tappio',
    description: 'tappio, alijäämä',
  },
  {
    id: 'K31',
    document: 'rental-income',
    heading: '4.1 Satunnainen vuokraaminen',
    description:
      'satunnainen ja lyhytaikainen vuokraus, oman asunnon vuokraaminen, Airbnb',
  },
  {
    id: 'K32',
    document: 'rental-income',
    heading: '4.2 Vuokraus alihintaan lähipiirille',
    description:
      'vuokraus alle käyvän vuokran lähipiirille, lapselle, sukulaiselle',
  },
  {
    id: 'K41',
    document: 'rental-income',
    heading: '5.1 Ilmoitus- ja muistiinpanovelvollisuus',
    description: 'ilmoittaminen, muistiinpanot, tositteiden säilytys',
  },
  {
    id: 'K42',
    document: 'rental-income',
    heading: '5.2 Ennakkoperintä',
    description: 'ennakkovero, verokortti',
  },
  {
    id: 'K43',
    document: 'form-7h',
    heading: '7H Vuokratulot – osakehuoneistot, täyttöohje',
    description: 'mihin 7H-lomaketta käytetään',
  },
  {
    id: 'K44',
    document: 'form-7h',
    heading: 'Milloin vuokratulot pitää ilmoittaa?',
    description: 'milloin ja miten vuokratulot ilmoitetaan, OmaVero, oikaisu',
  },
  {
    id: 'K45',
    document: 'form-7h',
    heading: 'Muut vuokratulot – valitse oikea lomake',
    description: 'mikä lomake: 7H, 7K, 7L, 16B, kiinteistö, ulkomaat',
  },
  {
    id: 'K47',
    document: 'form-7h',
    heading: '2 Osakehuoneisto',
    description:
      '7H: tiedot yhtiöstä, vuokralaisesta, vuokra-ajasta ja omistusosuudesta',
  },
  {
    id: 'K48',
    document: 'form-7h',
    heading:
      'Onko vuokralaisia tai vuokrausjaksoja ollut vuoden aikana useita / enemmän kuin yksi?',
    description:
      '7H kohta kohdalta: bruttovuokra, hoitovastikkeet, pääomavastikkeet, vuosikorjaukset, muut kulut, useita vuokralaisia, korot, perusparannus',
  },
  {
    id: 'K50',
    document: 'below-market',
    heading: 'Asunnon vuokraaminen alihintaan ja kulujen vähentäminen',
    description: 'alihintaan vuokraaminen',
  },
  {
    id: 'K51',
    document: 'below-market',
    heading: 'Mitä käypä vuokra tarkoittaa?',
    description: 'käypä vuokra',
  },
  {
    id: 'K52',
    document: 'below-market',
    heading: 'Mitä et voi vähentää verotuksessa?',
    description: 'alihinta: korot ja kulut joita ei voi vähentää',
  },
  {
    id: 'K53',
    document: 'below-market',
    heading: 'Mitä voit vähentää vuokratuloista?',
    description: 'alihinta: vähennettävät kulut, 0,27 €/km',
  },
  {
    id: 'K60',
    document: 'rental-overview',
    heading: 'Vuokratulot',
    description:
      'veroprosentti: paljonko vuokratulosta maksetaan veroa, 30 % ja 34 %',
    firstHeading: true,
  },
]
