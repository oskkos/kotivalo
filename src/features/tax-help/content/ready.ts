// The 12 ready tax questions' quotes (openspec: tax-help, "Ready tax questions"; design.md decision 9). They are the guidance's own sentences, copied word for word and the same in every language; a test checks each against `guidance/text.json`, so a change in the guidance fails the test of the ready answer that relies on it, and the answer is read again before the test is made to pass.

export interface ReadyQuote {
  /** The sentence's number: its section and its place in the section. */
  id: string
  text: string
}

export const READY_QUOTES = {
  'deposit-damage': [
    {
      id: 'K5.6',
      text: 'Vuokravakuus, jota ei palauteta vuokralaiselle vuokrasuhteen päättyessä sen vuoksi, että vuokralainen on aiheuttanut huoneistossa vahinkoa, on vuokranantajan saama verovapaa vahingonkorvaus (TVL 36 ja 78 §). Korjauksesta aiheutuneet menot ovat tällöin vuokratulosta vähennyskelpoisia vain siltä osin kuin ne ylittävät vuokravakuuden ja mahdollisen muun vuokralaiselta saadun vahingonkorvauksen.',
    },
    {
      id: 'K5.14',
      text: 'Vuokranantajan tarvikekulut 250 euroa jäävät alle palauttamatta jätetyn vuokravakuuden, joten vuokranantajalle ei synny verotuksessa vähennyskelpoisia menoja.',
    },
    {
      id: 'K5.13',
      text: 'Oman työn arvo ei ole vähennyskelpoinen meno verotuksessa.',
    },
  ],
  'deposit-rent': [
    {
      id: 'K5.5',
      text: 'Jos vakuus sen sijaan käytetään maksamatta jääneen vuokran kattamiseen tai vuokrasuhteen viimeisten kuukausien vuokran maksamiseen, vakuus on käytetyltä määrältään vuokranantajan veronalaista tuloa.',
    },
    {
      id: 'K5.4',
      text: 'Jos vakuus palautetaan vuokralaiselle vuokrasuhteen päättymisen yhteydessä, vakuus ei missään vaiheessa siirry vuokranantajan omistukseen eikä ole hänen tuloansa.',
    },
  ],
  'financing-charge': [
    {
      id: 'K21.12',
      text: 'Yhtiön kirjanpidossa pääomasijoituksena käsitelty eli rahastoitu vastike ei ole vähennyskelpoinen meno vuokratulosta.',
    },
    {
      id: 'K21.13',
      text: 'Rahastoitu vastike lisätään osakkeen hankintamenoon ja otetaan huomioon osakehuoneiston mahdollista luovutusvoittoa tai -tappiota laskettaessa.',
    },
    {
      id: 'K21.6',
      text: 'Osakehuoneistosta saadusta vuokratulosta on vähennyskelpoista menoa vastike, joka on kirjattu asunto-osakeyhtiön tai kiinteistöosakeyhtiön kirjanpidossa tuloksi.',
    },
    {
      id: 'K21.30',
      text: 'Tiedon vastikkeen kirjanpidollisesta käsittelystä saa yhtiön isännöitsijältä.',
    },
  ],
  appliance: [
    {
      id: 'K14.3',
      text: 'Hankintamenon voi kuitenkin vähentää vuosimenona, jos kalusteen tai kodinkoneen hankintameno on enintään 1 200 euroa.',
    },
    {
      id: 'K14.4',
      text: 'Esimerkiksi enintään 1 200 euroa maksavan hellan tai jääkaapin vaihtamisesta aiheutuneet menot voi siten vähentää vuosikorjauskuluna.',
    },
    {
      id: 'K14.6',
      text: 'Poiston määrä on enintään 25 prosenttia kalusteen tai kodinkoneen menojäännöksestä.',
    },
  ],
  'repair-or-improvement': [
    {
      id: 'K16.4',
      text: 'Vuosikorjausmenot vähennetään vuokratulosta sinä vuonna, jona ne on maksettu.',
    },
    {
      id: 'K16.5',
      text: 'Vuosikorjausmenoista on kyse silloin, kun rakennus tai huoneisto saatetaan alkuperäistä vastaavaan kuntoon.',
    },
    {
      id: 'K17.8',
      text: 'Oikeuskäytännössä parvekkeen lasituksesta aiheutuneet menot on katsottu perusparannusmenoksi, koska huoneisto on muuttunut entistä tasokkaammaksi.',
    },
    {
      id: 'K17.4',
      text: 'Perusparannusmeno vähennetään kuitenkin aina yhtä suurina vuotuisina poistoina kymmenenä verovuotena, jos menon todennäköinen vaikutusaika on pitempi kuin kymmenen vuotta (EVL 24 §).',
    },
  ],
  'before-first-tenant': [
    {
      id: 'K18.2',
      text: 'Välittömästi hankinnan jälkeen ja ennen vuokrauskäyttöä tehdyn remontin kustannukset lisätään osakehuoneiston tai rakennuksen hankintamenoon riippumatta siitä, onko remontissa kyse vuosikorjauksesta vai perusparannuksesta (KHO 2000:51).',
    },
    {
      id: 'K10.14',
      text: 'Vuosikorjauskulut ovat vähennyskelpoisia vuosimenoina, jos remontti tehdään sen jälkeen, kun vuokralainen on tosiasiassa muuttanut huoneistoon tai rakennukseen asumaan (katso luku 3.7.3).',
    },
  ],
  'own-work': [
    {
      id: 'K16.2',
      text: 'Oman työn osuus ei ole vähennyskelpoista missään tilanteessa.',
    },
    { id: 'K16.9', text: 'seinät maalataan tai tapetoidaan' },
    {
      id: 'K16.4',
      text: 'Vuosikorjausmenot vähennetään vuokratulosta sinä vuonna, jona ne on maksettu.',
    },
  ],
  furnished: [
    {
      id: 'K15.6',
      text: 'Kaavamainen vähennys on 40 euroa kuukaudessa, kun vuokrauksen kohteena on kalustettu yksiö tai huone.',
    },
    {
      id: 'K15.7',
      text: 'Jos vuokrauksen kohteena on kalustettu kaksio tai suurempi asunto, vähennyksen määrä on 60 euroa kuukaudessa.',
    },
    {
      id: 'K15.2',
      text: 'Kalustettua asuntoa vuokrattaessa verovelvollinen voi tehdä kalustuksesta vähennyksen joko kaavamaisesti tai todellisten menojen suuruisena.',
    },
    {
      id: 'K15.8',
      text: 'Vähennyksen määrään ei vaikuta vuokralaisten lukumäärä.',
    },
  ],
  interest: [
    {
      id: 'K29.4',
      text: 'Korkoja ei siis vähennetä suoraan vuokratulosta vaan erikseen kaikista pääomatuloista.',
    },
    {
      id: 'K29.5',
      text: 'Edellytyksenä vähentämiselle on, että vuokraustoiminnalla on vakaa tulonhankkimistarkoitus, jona pidetään käyvän vuokran perimistä.',
    },
    {
      id: 'K48.18',
      text: 'Jos olet ottanut velan huoneiston hankintaa varten, älä ilmoita velan korkoja tällä lomakkeella, sillä korot vähennetään erikseen kaikista pääomatuloista.',
    },
    {
      id: 'K48.19',
      text: 'Kyse on tulonhankkimisvelasta, jonka voit ilmoittaa OmaVerossa.',
    },
  ],
  'empty-months': [
    {
      id: 'K10.18',
      text: 'Menot voivat olla vähennyskelpoisia myös siltä ajalta kuin asunto on väliaikaisesti tyhjillään esimerkiksi, kun vuokralainen vaihtuu tai remontin ajan, kunhan asunto on vuokraustoiminnan käytössä.',
    },
    {
      id: 'K10.19',
      text: 'Verovelvollisen on osoitettava asunnon vuokraustarkoitus esimerkiksi vuokrausilmoituksin tai välityssopimuksin.',
    },
    {
      id: 'K10.20',
      text: 'Jos asunto on tyhjillään pitkän aikaa, ei vuokrausta välttämättä pidetä enää tulonhankkimistoimintana.',
    },
  ],
  'co-owned': [
    {
      id: 'K10.5',
      text: 'Menot vähennetään samalla tavoin omistusosuuksien suhteessa kuin vuokratulokin verotetaan.',
    },
    {
      id: 'K10.6',
      text: 'Jos vuokralle annettu omaisuus omistetaan puoliksi, myös vuokratulon hankkimisesta aiheutuneet menot vähennetään puoliksi kummallakin omistajalla, vaikka toinen omistajista olisi yksin maksanut kustannukset.',
    },
  ],
  trips: [
    {
      id: 'K13.3',
      text: 'Myös asunto- tai kiinteistöosakeyhtiön yhtiökokoukseen tai yhtiön hallituksen jäsenenä hallituksen kokoukseen vuokrausaikana tehdyt matkat ovat vuokraustoimintaan liittyviä matkoja.',
    },
    {
      id: 'K13.4',
      text: 'Vähennyksen perusteena ovat matkoista aiheutuneet todelliset kustannukset.',
    },
    {
      id: 'K13.2',
      text: 'Vuokraustoimintaan liittyviä matkoja voivat olla esimerkiksi esittely-, tarkastus- ja huoltokäynnit sekä vuokrasopimuksen tekemiseen liittyvät matkat.',
    },
  ],
} as const satisfies Record<string, readonly ReadyQuote[]>

/** The ready questions' ids, in the order the page lists them. */
export type ReadyQuestionId = keyof typeof READY_QUOTES

export const READY_QUESTION_IDS = Object.keys(READY_QUOTES) as ReadyQuestionId[]

/** A ready question as a language gives it; the quotes are the same for all. */
export interface ReadyText {
  question: string
  answer: string
}

export type ReadyTexts = Record<ReadyQuestionId, ReadyText>
