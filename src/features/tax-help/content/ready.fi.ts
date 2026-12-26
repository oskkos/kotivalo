// The ready tax questions in Finnish (openspec: tax-help, "Ready tax
// questions"). Each answer is written from its quotes (ready.ts) and read by the
// owner of the app before release; a change here or in the guidance's text is read again.
import type { ReadyTexts } from './ready'

export const readyFi: ReadyTexts = {
  'deposit-damage': {
    question:
      'En palauttanut vuokravakuutta, koska vuokralainen rikkoi keittiön. Maksanko siitä veroa ja voinko vähentää korjauksen?',
    answer:
      'Vakuus, jota ei palauteta vahingon vuoksi, on verovapaata vahingonkorvausta, joten siitä ei makseta veroa. Korjauksen kulut voi vähentää vuokratulosta vain siltä osin kuin ne ylittävät vakuuden ja muun vuokralaiselta saadun korvauksen. Oman työn arvoa ei voi vähentää.',
  },
  'deposit-rent': {
    question: 'Käytin vuokravakuuden maksamattomaan vuokraan. Onko se tuloa?',
    answer:
      'Kyllä. Vakuus on veronalaista tuloa siltä määrältä, jonka käytit maksamatta jääneen vuokran kattamiseen. Jos palautat vakuuden vuokralaiselle, se ei ole sinun tuloasi.',
  },
  'financing-charge': {
    question:
      'Taloyhtiö rahastoi rahoitusvastikkeen. Saanko vähentää sen vuokratulosta?',
    answer:
      'Et. Rahastoitu vastike ei ole vähennyskelpoinen, vaan se lisätään osakkeen hankintamenoon. Vähennyskelpoinen on vain vastike, jonka yhtiö on kirjannut tuloksi eli tulouttanut. Sen tiedon saat isännöitsijältä.',
  },
  appliance: {
    question:
      'Ostin vuokra-asuntoon jääkaapin tai pesukoneen. Voinko vähentää sen kerralla?',
    answer:
      'Voit, jos hankintameno on enintään 1 200 euroa: silloin menon voi vähentää vuosikorjauskuluna kerralla. Kalliimman laitteen hankintameno vähennetään poistoina, joiden määrä on enintään 25 prosenttia laitteen menojäännöksestä vuodessa. Poisto tehdään laite kerrallaan.',
  },
  'repair-or-improvement': {
    question: 'Onko remontti vuosikorjausta vai perusparannusta?',
    answer:
      'Vuosikorjauksessa asunto saatetaan alkuperäistä vastaavaan kuntoon, ja sen menot vähennetään vuokratulosta sinä vuonna, jona ne maksetaan. Perusparannuksessa asunto muuttuu entistä tasokkaammaksi, esimerkiksi kun parvekkeelle asennetaan lasit. Osakehuoneiston perusparannusta ei voi vähentää vuosimenona. Voit vaatia sen vähennettäväksi tasapoistoina enintään kymmenessä vuodessa.',
  },
  'before-first-tenant': {
    question:
      'Ostin asunnon ja remontoin sen ennen ensimmäistä vuokralaista. Saanko vähentää remontin vuosikuluna?',
    answer:
      'Et. Heti hankinnan jälkeen ja ennen vuokrausta tehdyn remontin kulut lisätään asunnon hankintamenoon, vaikka kyse olisi vuosikorjauksesta. Vuosikorjauskulut voi vähentää vuosimenoina, kun remontti tehdään sen jälkeen, kun vuokralainen on tosiasiassa muuttanut asuntoon.',
  },
  'own-work': {
    question:
      'Maalasin vuokra-asunnon seinät itse. Voinko vähentää oman työni arvon?',
    answer:
      'Et. Oman työn osuus ei ole vähennyskelpoista missään tilanteessa. Seinien maalaaminen on vuosikorjausta, ja vuosikorjausmenot vähennetään vuokratulosta sinä vuonna, jona ne on maksettu.',
  },
  furnished: {
    question: 'Vuokraan kalustettua kaksiota. Paljonko on kalustevähennys?',
    answer:
      'Kaavamainen vähennys on 60 euroa kuukaudessa, kun vuokrataan kalustettua kaksiota tai sitä suurempaa asuntoa, ja 40 euroa kuukaudessa kalustetusta yksiöstä tai huoneesta. Vuokralaisten määrä ei vaikuta vähennykseen. Voit tehdä vähennyksen myös todellisten menojen suuruisena.',
  },
  interest: {
    question: 'Voinko vähentää sijoitusasunnon lainan korot vuokratulosta?',
    answer:
      'Korkoja ei vähennetä suoraan vuokratulosta, vaan erikseen kaikista pääomatuloistasi. Älä siis ilmoita velan korkoja 7H-lomakkeella. Tulonhankkimisvelan voit ilmoittaa OmaVerossa. Vähennyksen edellytyksenä on, että vuokraustoiminnalla on vakaa tulonhankkimistarkoitus, jona pidetään käyvän vuokran perimistä.',
  },
  'empty-months': {
    question:
      'Asunto oli kaksi kuukautta tyhjillään vuokralaisten välissä. Saanko vähentää niiden kuukausien hoitovastikkeet?',
    answer:
      'Voit, jos asunto on koko ajan vuokraustoiminnan käytössä. Menot voivat olla vähennyskelpoisia myös ajalta, jona asunto on väliaikaisesti tyhjillään, esimerkiksi kun vuokralainen vaihtuu. Sinun pitää pystyä osoittamaan vuokraustarkoitus, esimerkiksi vuokrausilmoituksin. Jos asunto on tyhjillään pitkän aikaa, vuokrausta ei välttämättä pidetä enää tulonhankkimistoimintana.',
  },
  'co-owned': {
    question:
      'Omistamme asunnon puoliksi puolisoni kanssa, mutta minä maksoin koko remontin. Kumpi sen vähentää?',
    answer:
      'Kumpikin vähentää remontin kulut puoliksi, vaikka vain toinen maksoi ne. Menot vähennetään samalla omistusosuuksien suhteessa kuin vuokratulokin verotetaan.',
  },
  trips: {
    question:
      'Ajoin omalla autolla taloyhtiön yhtiökokoukseen. Voinko vähentää matkan?',
    answer:
      'Voit. Yhtiökokoukseen vuokrausaikana tehdyt matkat ovat vuokraustoimintaan liittyviä matkoja. Vähennyksen perusteena ovat matkoista aiheutuneet todelliset kustannukset. Vuokraustoimintaan liittyviä matkoja ovat myös esittely-, tarkastus- ja huoltokäynnit.',
  },
}
