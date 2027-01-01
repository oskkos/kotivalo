import { em, link, p, strong, support, ul, type LegalDocument } from './types'

const OMBUDSMAN = link('tietosuoja.fi', 'https://tietosuoja.fi')
const DPF = link(
  'dataprivacyframework.gov',
  'https://www.dataprivacyframework.gov/list',
)

export const privacyFi: LegalDocument = {
  title: 'Tietosuojaseloste',
  intro: [
    'Tämä seloste kertoo, miten Kotivalo käsittelee henkilötietojasi. Selosteen alkuperäinen kieli on suomi; ruotsin- ja englanninkieliset versiot ovat käännöksiä.',
  ],
  sections: [
    {
      heading: 'Rekisterinpitäjä',
      blocks: [
        p(
          'Kotivaloa ylläpitää Oskari Kosonen (Y-tunnus 3675431-4). Tietosuojaa koskevat kysymykset ja pyynnöt: ',
          support,
          '.',
        ),
      ],
    },
    {
      heading: 'Mitä tietoja käsittelemme ja miksi',
      blocks: [
        p(
          strong('Käyttäjätili.'),
          ' Sähköpostiosoitteesi, nimi jonka annat itsellesi, kieli ja ulkoasuvalinta sekä tilin luontiaika. Sähköpostiosoitteella kirjaudut sisään, ja nimesi näkyy niille, joiden kanssa jaat asunnon. Lisäksi tallennetaan, minkä sovelluksen uutuuksista olet viimeksi nähnyt, jotta Kotivalo tietää, onko sinulle jotain uutta. Peruste: käyttöehtojen mukaisen palvelun tarjoaminen sinulle (sopimus).',
        ),
        p(
          strong('Kirjautuminen.'),
          ' Kertakäyttöiset kirjautumis-, poisto- ja osoitteenvaihtokoodit sekä istunnot. Kun vaihdat sähköpostiosoitteen, uuden osoitteen koodi tallennetaan osoitteineen, kunnes se vanhenee. Istuntoon tallentuu selaimen tunniste, ei IP-osoitetta. IP-osoitetta käytetään koodipyyntöjen ja selaimen virheraporttien rajoittamiseen. Peruste: sopimus sekä oikeutettu etu palvelun suojaamiseen väärinkäytöltä.',
        ),
        p(
          strong('Asuntojen tiedot.'),
          ' Asunnot, omistusosuudet, vastikkeet, kirjaukset ja kuitit, vuokrasuhteet, vuokranmaksut, vakuudet ja dokumentit, jotka itse tallennat. Peruste: sopimus. Niistä henkilötiedoista, joita tallennat muista ihmisistä, kuten vuokralaisista, kerrotaan kohdassa ',
          em('Vuokralaisten tiedot'),
          '.',
        ),
        p(
          strong('Talon yhteystiedot ja muistiinpanot.'),
          ' Asuntokohtaiset huoltoyhtiön, isännöitsijän ja muiden yhteystiedot (nimi, puhelinnumerot, sähköpostiosoite, verkkosivu ja vikailmoituslomakkeen osoite) sekä lyhyet muistiinpanot saunavuoroista, pyykkitilasta, jätehuollosta ja pysäköinnistä. Yhteystieto voi nimetä yhteyshenkilön puhelinnumeroineen ja sähköpostiosoitteineen. Ne näkyvät kaikille, joilla on pääsy asuntoon. Peruste: sopimus.',
        ),
        p(
          strong('Kotivalo Plus.'),
          ' Onko sinulla Kotivalo Plus ja milloin se myönnettiin, milloin määräaikainen Plus päättyy sekä mikä asunnoistasi on ilmaisversiossa aktiivinen asunto. Niillä ratkaistaan, mihin asuntoihin voit kirjata tietoja ja paljonko tallennustilaa sinulla on. Lisäksi se, luetaanko kuittisi ja vastikelaskusi tekoälyllä (oletuksena päällä); voit muuttaa valintaa uuden menon ja uuden dokumentin lomakkeella. Peruste: sopimus.',
        ),
        p(
          strong('Kotivalo Plussan ostaminen.'),
          ' Kun ostat Kotivalo Plussan, tallennamme tilauksen tunnukset maksupalvelussa, tilan, hinnan, laskutusvälin, kauden ja päättymisen päivät sekä mahdollisen peruutuksen ja palautuksen ajat. Kortin tiedot annat suoraan maksupalvelulle, eikä Kotivalo näe niitä. Peruste: sopimus. Kirjanpitoon säilytämme tositteet ostoista ja palautuksista. Peruste: lakisääteinen velvoite.',
        ),
        p(
          strong('Taloyhtiön papereiden lukemiset.'),
          ' Kun Kotivalo Plus lukee taloyhtiön paperin (vastikelaskun tai -ilmoituksen, tiedotteen, yhtiökokouskutsun, pöytäkirjan tai tilinpäätöksen), tallennamme lukemisen dokumentin yhteyteen: paperin yhtiön ja asunnon tunnuksen, sen luokan, jaksot, rivien nimet ja summat, rahoitusvastikkeen käsittelyn ja lauseen, josta se luettiin, sekä korjaukset, jotka teet. Lukemiseen kuuluvat paperin tiivistelmä ja sen mainitsemat päivämäärät sekä korjauksesi niihin; tiivistelmä voi mainita henkilöitä, vaikka tekoälyä on pyydetty jättämään nimet pois. Lisäksi tallennamme nimet, jotka olet yhdistänyt asunnon vastikkeeseen, jotta seuraava lasku tunnistetaan. Ne näkyvät niille, jotka saavat kirjata asunnon tietoja. Paperin tiedosto lähtee lukemiseen heti, kun valitset sen dokumentin lomakkeella, myös jos et tallenna dokumenttia. Kun lukeminen on valmis, selain pitää sen sinetöitynä enintään 24 tuntia, ja se tallennetaan vasta, kun tallennat dokumentin; sinetöityä lukemista ei säilytetä palvelimella. Peruste: sopimus (Kotivalo Plussan ominaisuus).',
        ),
        p(
          strong('Kirjausoikeus.'),
          ' Onko sinulla jäsenenä kirjausoikeus sinulle jaettuun asuntoon ja milloin se annettiin. Sillä ratkaistaan, voitko kirjata asunnon tietoja. Se näkyy kaikille, joilla on pääsy asuntoon. Peruste: sopimus.',
        ),
        p(
          strong('Muistutukset.'),
          ' Se, onko muistutukset sähköpostiin -valinta päällä (oletuksena päällä), sekä merkintä jo lähetetyistä muistutuksista: kenelle, mistä asunnosta, minkä lajin muistutus ja mitä se koski, ja milloin se lähetettiin. Merkinnällä varmistetaan, ettei samaa muistutusta lähetetä kahdesti. Peruste: sopimus.',
        ),
        p(
          strong('Muistutukset ilmoituksina.'),
          ' Kun otat ilmoitukset käyttöön laitteessa, tallennamme selaimen ilmoituspalvelun antaman tilauksen: osoitteen, jolla ilmoitus toimitetaan laitteeseen, sen salausavaimet ja käyttöönoton ajan. Lähetetyistä muistutusilmoituksista pidetään samanlainen merkintä kuin sähköpostimuistutuksista. Peruste: sopimus.',
        ),
        p(
          strong('Ilmoitukset muutoksista.'),
          ' Ilmoitus muutoksesta lähetetään laitteisiin, joissa ilmoitukset ovat käytössä. Lähetetyistä ilmoituksista muutoksista ei pidetä merkintää. Peruste: sopimus.',
        ),
        p(
          strong('Muutoshistoria.'),
          ' Kun jonkun Kotivalo Plussan kattamaa asuntoa muutetaan, tallennamme, kuka muutoksen teki, minkä lajin muutos oli, mitä tietuetta se koski (tunnuksena) ja milloin. Summia, nimiä tai muuta tekstiä ei tallenneta: ne luetaan asunnon nykyisistä tiedoista, kun muutos näytetään. Muutokset näkyvät kaikille, joilla on pääsy asuntoon, tekijän nimellä tai merkinnällä Sinä. Peruste: sopimus (Kotivalo Plussan ominaisuus).',
        ),
        p(
          strong('Vuokratili ja viitenumero.'),
          ' Kotivalo Plussan vuokralaskua varten tallennamme vuokrasuhteelle tilin, jolle vuokra maksetaan (IBAN), tilinomistajan nimen ja vuokrasuhteen viitenumeron. Ne näkyvät kaikille, joilla on pääsy asuntoon, ja tulostuvat vuokralaskuihin, jotka annat vuokralaiselle. Lasku piirretään selaimessasi eikä sitä tallenneta. Peruste: sopimus (Kotivalo Plussan ominaisuus).',
        ),
        p(
          strong('Sähköpostit.'),
          ' Kotivalo lähettää kirjautumiskoodit, tilin poiston vahvistuskoodit, sähköpostiosoitteen vaihdon koodit, ilmoituksen vanhaan osoitteeseen sähköpostiosoitteen vaihdosta (siinä näkyy uusi osoite), asunnon jakokutsut, Kotivalo Plussan muistutukset sekä vahvistukset Kotivalo Plussan tilauksesta ja oston peruuttamisesta. Kutsussa näkyy kutsujan nimi ja sähköpostiosoite. Kutsun saajan sähköpostiosoitteen saamme kutsujalta. Muistutuksessa näkyy asunnon osoite, vuokralaisen nimi, summia ja päivämääriä: myöhässä oleva vuokra, päättyvä vuokrasuhde, palauttamaton vakuus tai verokauden alku. Tilausvahvistuksessa näkyy hinta, laskutusväli ja tilauksen päivämääriä, ja peruuttamisen vahvistuksessa ilmoituksessa antamasi nimi, ilmoituksen aika, ostopäivä ja hinta. Peruste: sopimus; kutsun vastaanottajan osalta kutsujan oikeutettu etu jakaa asunto.',
        ),
        p(
          strong('Lokit.'),
          ' Palvelu kirjaa tapahtumia vikojen selvittämiseksi. Lokeihin tallentuu käyttäjän tunniste (satunnainen tunnus), ei nimeä, sähköpostiosoitetta tai summia. Peruste: oikeutettu etu pitää palvelu toimivana ja turvallisena.',
        ),
        p(
          strong('Evästeet.'),
          ' Kotivalo käyttää vain toiminnan kannalta välttämättömiä evästeitä: kirjautumisen, kielen ja ulkoasun. Lisäksi selain säilyttää laitteellasi kaksi asiaa, joita ei lähetetä Kotivalolle: päivän, jolloin suljit asennuskortin, ja asunnon, jonka valitsit viimeksi uuden kirjauksen lomakkeella. Jos valitset kielen ennen kirjautumista, selain muistaa valinnan, kunnes kirjaudut tai suljet välilehden, ja valinta lähetetään Kotivalolle kirjautuessasi. Avoin demo (demo.kotivalo.app) muistaa valitsemasi roolin evästeellä, kunnes suljet selaimen, eikä demoon kirjoittamaasi tallenneta. Analytiikkaa tai mainontaa ei ole.',
        ),
        p(
          strong('Pakolliset tiedot.'),
          ' Sähköpostiosoite ja nimi tarvitaan palvelun käyttämiseen: ilman niitä et voi kirjautua etkä käyttää Kotivaloa. Kaikki muut tiedot tallennat vapaaehtoisesti.',
        ),
        p(
          strong('Automaattiset päätökset.'),
          ' Kotivalo ei tee sinua koskevia automaattisia päätöksiä eikä profiloi. Veroluvut ja veroarvio ovat laskelmia, joita käytät apuna.',
        ),
      ],
    },
    {
      heading: 'Kuinka kauan tietoja säilytetään',
      blocks: [
        ul(
          [
            'Käyttäjätili ja asuntojen tiedot säilyvät, kunnes poistat ne tai tilisi. Kun poistat tilisi, nimesi ja sähköpostiosoitteesi poistetaan. Niissä asunnoissa, jotka jäävät muille omistajille, tekemäsi kirjaukset säilyvät ja näkyvät nimellä ',
            em('Poistettu käyttäjä'),
            '.',
          ],
          [
            'Istunto päättyy 30 päivän käyttämättömyyden jälkeen tai kun kirjaudut ulos. Koodit ovat voimassa 10 minuuttia. Vanhentuneet istunnot ja koodit poistetaan vuorokauden kuluessa.',
          ],
          [
            'Rajoittamiseen käytetyt IP-osoitteet poistetaan viimeistään kahden vuorokauden kuluttua.',
          ],
          ['Vanhentuneet jakokutsut poistetaan vuorokauden kuluessa.'],
          ['Lokit säilyvät 7 päivää.'],
          [
            'Merkintä lähetetystä muistutuksesta säilyy 60 päivää lähetyksestä.',
          ],
          [
            'Laitteen ilmoitustilaus säilyy, kunnes poistat ilmoitukset käytöstä laitteessa, kirjaudut ulos laitteessa, vaihdat tilin sähköpostiosoitteen toisessa laitteessa, ilmoituspalvelu kertoo tilauksen päättyneen tai poistat tilisi.',
          ],
          [
            'Vuokratili, tilinomistajan nimi ja viitenumero säilyvät niin kauan kuin vuokrasuhde, kuten asuntojen muut tiedot.',
          ],
          [
            'Muutoshistoria säilyy 90 päivää. Poistetun tilin tekemät muutokset säilyvät asuntojen historiassa nimellä Poistettu käyttäjä tämän ajan.',
          ],
          [
            'Talon yhteystiedot ja muistiinpanot säilyvät, kunnes muutat tai poistat ne tai asunnon.',
          ],
          [
            'Taloyhtiön paperin lukeminen ja tiivistelmä säilyvät niin kauan kuin sen dokumentti, ja rivien nimet, jotka olet yhdistänyt vastikkeeseen, niin kauan kuin vastike.',
          ],
          [
            'Tilauksen tiedot säilyvät Kotivalossa, kunnes poistat tilisi. Ostojen ja palautusten tositteet säilytetään kuusi vuotta sen vuoden lopusta, jona tilikausi päättyi, koska kirjanpitolaki edellyttää sitä. Ne säilyvät maksupalvelussa ja Kotivalon kirjanpidossa myös tilin poistamisen jälkeen.',
          ],
          [
            'Varmuuskopiot säilyvät 30 päivää. Sovelluksessa poistetut tiedot poistuvat siis kokonaan viimeistään 30 päivän kuluttua.',
          ],
          ['Resend säilyttää lähetetyt sähköpostit 30 päivää.'],
        ),
      ],
    },
    {
      heading: 'Kuka tietoja käsittelee',
      blocks: [
        p('Tietoja käsittelevät Kotivalon puolesta nämä palveluntarjoajat:'),
        ul(
          [
            strong('Cloudflare, Inc.'),
            ': sovelluksen palvelimet, tietokanta, tiedostot, varmuuskopiot ja lokit. Tietokanta, tiedostot ja varmuuskopiot sijaitsevat EU:ssa.',
          ],
          [
            strong('Resend, Inc.'),
            ': sähköpostien lähetys: kirjautumis-, poisto- ja osoitteenvaihtokoodit, ilmoitus vanhaan osoitteeseen sähköpostiosoitteen vaihdosta (siinä näkyy uusi osoite), jakokutsut, muistutukset, joissa on asunnon osoite, vuokralaisen nimi, summia ja päivämääriä, Kotivalo Plussan tilausvahvistus, jossa on hinta, laskutusväli ja päivämääriä, sekä vahvistus oston peruuttamisesta, jossa on ilmoituksessa antamasi nimi, ilmoituksen aika, ostopäivä ja hinta. Vastaanottajan osoite ja viestin sisältö tallentuvat Yhdysvaltoihin.',
          ],
          [
            strong('Mistral AI SAS'),
            ': kuitin, laskun tai taloyhtiön paperin lukeminen Kotivalo Plussassa. Palveluun lähtee tiedoston kuva tai PDF, jossa voi näkyä nimiä, osoitteita ja maksukortin viimeisiä numeroita. Palvelu käsittelee sen EU:ssa tai ETA:ssa sijaitsevissa tietokeskuksissa, eikä säilytä sitä lukemisen jälkeen eikä käytä sitä mallien kouluttamiseen. Myös verokysymykseen vastaaminen Kotivalo Plussassa: palveluun lähtee kysymyksen teksti sellaisenaan, samoin ehdoin. Kotivalo ei tallenna kysymystä eikä vastausta.',
          ],
          [
            strong('Stripe Payments Europe, Limited'),
            ' (Irlanti): Kotivalo Plussan maksut, tilaukset, kuitit ja palautukset. Palveluun lähtee sähköpostiosoitteesi, kielesi ja satunnainen käyttäjätunnuksesi, kun siirryt maksamaan, ja uusi sähköpostiosoitteesi, jos vaihdat osoitetta myöhemmin. Kortin tiedot annat Stripen sivulla. Stripe käsittelee tietoja Kotivalon puolesta ja omana rekisterinpitäjänään, kun se estää petoksia, täyttää lakisääteisiä velvoitteitaan ja välittää maksun pankeille. Tietoja siirretään myös Yhdysvaltoihin.',
          ],
        ),
        p(
          'Tietoja siirretään Yhdysvaltoihin EU:n ja Yhdysvaltojen välisen tietosuojakehyksen (Data Privacy Framework) perusteella; Cloudflare, Resend ja Stripe ovat sitoutuneet siihen. Varalla ovat Euroopan komission vakiosopimuslausekkeet. Osa Mistral AI:n omista alikäsittelijöistä, kuten tietoturvapalvelut, voi toimia ETA:n ulkopuolella; siirrot perustuvat silloin Euroopan komission päätökseen tietosuojan riittävyydestä tai vakiosopimuslausekkeisiin.',
        ),
        p(
          'Yritysten sitoutumisen voit tarkistaa tietosuojakehyksen luettelosta (',
          DPF,
          '). Kopion vakiosopimuslausekkeista saat pyytämällä osoitteesta ',
          support,
          '.',
        ),
        p(
          strong('Selaimen ilmoituspalvelu.'),
          ' Jos otat ilmoitukset käyttöön laitteessa, ilmoitus kulkee selaimesi valmistajan ilmoituspalvelun kautta (Google, Apple, Mozilla tai Microsoft). Ilmoitus on salattu niin, ettei palvelu voi lukea sitä. Muistutuksen ilmoituksessa näkyy laitteella, myös sen lukitusnäytöllä, muistutuksen laji ja asunnon osoite, ei nimiä eikä summia. Kun muutat asunnon tietoja, muut, joilla on pääsy asuntoon, saavat ilmoituksen muutoksesta: siinä näkyy nimesi, muutoksen laji ja asunnon osoite, myös heidän lukitusnäytöllään, mutta ei summia eikä vuokralaisen nimeä.',
        ),
        p(
          'Asunnon tiedot näkyvät kaikille, joiden kanssa olet jakanut asunnon. Tietoja ei myydä eikä luovuteta muille.',
        ),
      ],
    },
    {
      heading: 'Oikeutesi',
      blocks: [
        ul(
          [
            strong('Pääsy tietoihin:'),
            ' voit ladata tallentamasi tiedot tilisivun kohdasta ',
            em('Lataa tiedot'),
            '. Kopion muista tiedoistasi, kuten istunnoista, saat pyytämällä osoitteesta ',
            support,
            '.',
          ],
          [
            strong('Siirto-oikeus:'),
            ' ',
            em('Lataa tiedot'),
            ' antaa tietosi taulukkoina ja tiedostoina, joita voit käyttää muissa palveluissa.',
          ],
          [
            strong('Oikaiseminen:'),
            ' voit muuttaa nimeäsi ja sähköpostiosoitettasi tilisivulla sekä tallentamiasi tietoja sovelluksessa.',
          ],
          [
            strong('Poistaminen:'),
            ' voit poistaa tilisi tilisivun kohdasta ',
            em('Poista tili'),
            '.',
          ],
          [
            strong('Käsittelyn rajoittaminen:'),
            ' kirjoita osoitteeseen ',
            support,
            '.',
          ],
          [
            strong('Valitus:'),
            ' voit tehdä valituksen tietosuojavaltuutetulle (',
            OMBUDSMAN,
            '), jos katsot, että tietojasi käsitellään lainvastaisesti.',
          ],
        ),
        p('Vastaamme pyyntöihin kuukauden kuluessa.'),
      ],
    },
    {
      heading: 'Oikeus vastustaa käsittelyä',
      blocks: [
        p(
          'Voit milloin tahansa vastustaa käsittelyä, joka perustuu oikeutettuun etuun: koodipyyntöjen ja virheraporttien rajoittamista, lokeja ja kutsuja. Kirjoita osoitteeseen ',
          support,
          '. Lopetamme käsittelyn, ellei sen jatkamiseen ole painavaa perustetta, kuten palvelun suojaaminen väärinkäytöltä.',
        ),
      ],
    },
    {
      heading: 'Käsittelyn riskit',
      blocks: [
        ul(
          [
            'Kuka tahansa, joka pääsee sähköpostiisi, voi kirjautua tilillesi. Suojaa sähköpostisi vahvalla salasanalla ja kaksivaiheisella tunnistautumisella.',
          ],
          [
            'Kaikki, joiden kanssa jaat asunnon, näkevät sen tiedot ja dokumentit, myös jäsenet, joiden omistusosuus on 0 %. Jaa asunto vain niille, joiden kuuluu nähdä ne.',
          ],
          [
            'Vuokrasopimuksissa on usein henkilötunnuksia. Jos tilillesi päästään luvatta, ne voivat paljastua.',
          ],
          [
            'Kotivaloa ylläpitää yksi henkilö. Yhteydet ovat salattuja, tiedostot yksityisiä ja tiedot varmuuskopioidaan päivittäin, mutta vikaa tai tietoturvaloukkausta ei voi kokonaan sulkea pois. Ilmoitamme oikeuksiasi uhkaavasta tietoturvaloukkauksesta ilman aiheetonta viivytystä.',
          ],
        ),
      ],
    },
    {
      heading: 'Vuokralaisten tiedot',
      blocks: [
        p(
          'Kun tallennat Kotivaloon vuokralaisen nimen, yhteystiedot tai vuokrasopimuksen, olet itse näiden tietojen rekisterinpitäjä ja Kotivalo käsittelee niitä puolestasi ',
          link('käyttöehtojen', '/terms'),
          ' mukaisesti. Vuokralainen voi pyytää tietojaan sinulta. Voit korjata ja poistaa vuokralaisen tiedot sovelluksessa.',
        ),
      ],
    },
    {
      heading: 'Muutokset',
      blocks: [
        p(
          'Kerromme selosteen muutoksista tällä sivulla päivityspäivän kanssa. Olennaisista muutoksista, kuten uudesta palveluntarjoajasta tai uudesta käyttötarkoituksesta, ilmoitamme lisäksi sähköpostilla ennen kuin ne tulevat voimaan.',
        ),
      ],
    },
  ],
}
