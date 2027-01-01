import {
  link,
  p,
  seller,
  strong,
  support,
  ul,
  withdrawalFormBlock,
  type LegalDocument,
} from './types'

export const termsFi: LegalDocument = {
  title: 'Käyttöehdot',
  intro: [
    'Ehtojen alkuperäinen kieli on suomi; ruotsin- ja englanninkieliset versiot ovat käännöksiä.',
  ],
  sections: [
    {
      heading: 'Palvelu',
      blocks: [
        p(
          'Kotivalo on vuokranantajan apuväline asuntojen, vuokrasuhteiden, tulojen ja menojen seurantaan. Palvelua ylläpitää Oskari Kosonen (Y-tunnus 3675431-4, ',
          support,
          '). Palvelussa on maksuton ilmaisversio ja laajempi Kotivalo Plus.',
        ),
      ],
    },
    {
      heading: 'Ilmaisversio ja Kotivalo Plus',
      blocks: [
        p(
          'Ilmaisversiossa voit kirjata tietoja yhteen asuntoon, ja kuitit ja dokumentit voivat viedä yhteensä 100 Mt. Arkistoituja asuntoja ja asuntoja, jotka jonkun Kotivalo Plus kattaa, ei lasketa. Kotivalo Plussassa ei ole asuntorajaa, ja tallennustilaa on 5 Gt. Kotivalo Plus kattaa kaikki asunnot, joista sen haltija omistaa osuuden, myös muiden omistajien osalta.',
        ),
        p(
          'Jos ylität ilmaisversion rajat, esimerkiksi kun Kotivalo Plus päättyy, muut asunnot jäävät vain luku -tilaan: niiden tiedot, lomakkeen 7H luvut ja tietojen lataus toimivat, mutta niihin ei voi kirjata uutta. Uusia tiedostoja ei voi tallentaa, ennen kuin tilaa vapautuu. Mitään ei poisteta.',
        ),
      ],
    },
    {
      heading: 'Käyttäjätili',
      blocks: [
        p(
          'Kirjaudut sähköpostiin lähetettävällä koodilla. Huolehdi siitä, ettei kukaan muu pääse sähköpostiisi. Nimesi näkyy niille, joiden kanssa jaat asunnon.',
        ),
        p(
          'Ylläpitäjä voi sulkea tilin, jota käytetään palvelun väärinkäyttöön, esimerkiksi roskapostin lähettämiseen kutsuilla tai palvelun kuormittamiseen.',
        ),
      ],
    },
    {
      heading: 'Verolaskelmat',
      blocks: [
        p(
          'Kotivalon laskemat luvut, kuten lomakkeen 7H luvut ja veroarvio, ovat apuväline. Ne perustuvat tallentamiisi tietoihin ja Kotivalon tulkintaan verosäännöistä. Vastaat itse veroilmoituksestasi: tarkista luvut ennen kuin ilmoitat ne.',
        ),
      ],
    },
    {
      heading: 'Kuittien ja vastikelaskujen lukeminen',
      blocks: [
        p(
          'Kotivalo Plus voi lukea kuitteja, laskuja ja taloyhtiön asiakirjoja tekoälyllä ja ehdottaa arvoja, kuten kirjauksen summaa, päivää ja kategoriaa tai muutoksia asunnon vastikkeisiin. Ehdotus on apuväline: tarkista tiedot ennen kuin tallennat tai hyväksyt ne.',
        ),
      ],
    },
    {
      heading: 'Verokysymykset',
      blocks: [
        p(
          'Kotivalo Plus voi vastata verokysymyksiin tekoälyllä Verohallinnon ohjeiden pohjalta. Vastaus voi olla väärä tai puutteellinen, eikä se ole veroneuvontaa. Tarkista vastaus Verohallinnon ohjeesta, ennen kuin luotat siihen.',
        ),
      ],
    },
    {
      heading: 'Vastuu',
      blocks: [
        p(
          'Ilmaisversio tarjotaan sellaisenaan, ilman takuuta sen toimivuudesta, saatavuudesta tai virheettömyydestä. Ylläpitäjä ei vastaa vahingoista, jotka johtuvat ilmaisversion käytöstä tai siitä, ettei se ole käytettävissä, ellei pakottava lainsäädäntö muuta edellytä.',
        ),
        p(
          'Kotivalo Plussaa koskee lakisääteinen virhevastuu. Siitä kerrotaan Kotivalo Plussan myyntiehdoissa.',
        ),
        p(
          'Lataa tietosi säännöllisesti tilisivulta, jos haluat pitää niistä oman kopion.',
        ),
      ],
    },
    {
      id: 'myyntiehdot',
      heading: 'Kotivalo Plussan myyntiehdot',
      blocks: [
        p(
          'Nämä ehdot koskevat Kotivalo Plussan ostamista. Muut käyttöehdot koskevat myös Plussaa.',
        ),
        ul(
          [strong('Myyjä.'), ' ', seller, ', ', support, '.'],
          [
            strong('Mitä ostat.'),
            ' Kotivalo Plussan sisältö ja käytön rajat kerrotaan ostosivulla ja tilausvahvistuksessa. Plus tulee käyttöösi, kun maksu on vahvistettu. Kotivalo toimii ajantasaisella selaimella ja tarvitsee verkkoyhteyden.',
          ],
          [
            strong('Hinta.'),
            ' Hinta on se, joka näkyy ostosivulla ja tilausvahvistuksessa. Maksetun kauden hinta ei muutu.',
          ],
          [
            strong('Hinnan muuttaminen.'),
            ' Myyjä voi korottaa voimassa olevan tilauksen hintaa vain, jos Kotivalo Plussan tuottamisen kulut nousevat: palvelin-, tekoäly-, sähköposti- tai maksupalvelun hinnat taikka arvonlisävero tai muu myyntiin kohdistuva vero. Korotus on enintään kulujen nousun suuruinen ja enintään 10\u00a0% vuodessa. Jos nämä kulut laskevat olennaisesti, hintaa lasketaan vastaavasti. Muutoksesta ja sen syystä ilmoitetaan sähköpostilla vähintään kuukautta ennen kuin se tulee voimaan, ja uusi hinta veloitetaan aikaisintaan seuraavan uusiutumisen yhteydessä. Jos et hyväksy uutta hintaa, voit päättää tilauksen ennen sitä.',
          ],
          [
            strong('Maksaminen.'),
            ' Maksat kortilla etukäteen vuodeksi tai kuukaudeksi kerrallaan. Maksun hoitaa Stripe. Kun tilaus uusiutuu, maksu veloitetaan samalta kortilta. Jos veloitus ei onnistu, sitä yritetään uudelleen, ja Plus on sen ajan käytössäsi. Jos maksu ei onnistu uusillakaan yrityksillä, tilaus päättyy.',
          ],
          [
            strong('Kesto ja päättäminen.'),
            ' Tilaus jatkuu, kunnes päätät sen. Voit päättää sen milloin tahansa tilisivulla, ja Plus on käytössäsi maksetun kauden loppuun. Kun päätät tilauksen itse, käyttämätöntä aikaa ei hyvitetä. Tilin poistaminen päättää tilauksen heti.',
          ],
          [
            strong('Peruuttaminen.'),
            ' Voit peruuttaa oston 14 päivän kuluessa syytä kertomatta, ja saat koko maksun takaisin. Ohje ja lomake ovat ',
            link('seuraavassa kohdassa', '#peruuttaminen'),
            '.',
          ],
          [
            strong('Virheet.'),
            ' Myyjällä on lakisääteinen vastuu digitaalisen palvelun virheistä. Jos Plus ei toimi niin kuin on luvattu, kirjoita osoitteeseen ',
            support,
            '. Sinulla on oikeus vaatia virheen oikaisemista. Jos virhettä ei oikaista, voit lain mukaan vaatia hinnanalennusta tai purkaa sopimuksen. Sinulla voi olla oikeus myös vahingonkorvaukseen.',
          ],
          [
            strong('Muutokset palveluun.'),
            ' Kotivalo Plussaa voidaan muuttaa, jos laki, viranomaisen päätös tai ohje sitä edellyttää, jos se on tarpeen tietoturvan tai väärinkäytön estämisen takia, jos ominaisuuden tarvitsema palveluntarjoaja tai tietolähde muuttuu tai lopettaa, tai kun ominaisuutta parannetaan tai se korvataan vastaavalla. Tekoälyominaisuuksien päivittäisiä käyttörajoja voidaan laskea, jos tekoälyn käytön kulut nousevat olennaisesti. Muutoksesta ei aiheudu sinulle kuluja, ja siitä kerrotaan sovelluksessa. Jos muutos haittaa käyttöäsi muuten kuin vähäisesti, kerromme siitä sähköpostilla vähintään 30 päivää etukäteen. Voit silloin purkaa sopimuksen 30 päivän kuluessa ilmoituksesta tai muutoksesta sen mukaan, kumpi on myöhemmin.',
          ],
          [
            strong('Muutokset ehtoihin.'),
            ' Jos et hyväksy käyttöehtojen uutta versiota, voit purkaa sopimuksen. Kirjoita silloin osoitteeseen ',
            support,
            ', ennen kuin poistat tilisi: päätämme tilauksen ja palautamme käyttämättömän ajan hinnan. Saat hyvityksen, vaikka olisit jo poistanut tilisi.',
          ],
          [
            strong('Milloin käyttämätön aika hyvitetään.'),
            ' Saat käyttämättömän ajan hinnan takaisin, jos purat sopimuksen edellä kerrotusta syystä, jos Kotivalo tai Kotivalo Plus lopetetaan tai jos ylläpitäjä sulkee tilisi. Lopettamisesta ilmoitetaan sähköpostilla vähintään 30 päivää etukäteen.',
          ],
          [
            strong('Erimielisyydet.'),
            ' Ota ensin yhteyttä osoitteeseen ',
            support,
            '. Jos asia ei selviä, saat apua kuluttajaneuvonnasta (',
            link(
              'kkv.fi/kuluttajaneuvonta',
              'https://www.kkv.fi/kuluttajaneuvonta/',
            ),
            ') ja voit viedä sen kuluttajariitalautakunnan käsiteltäväksi (',
            link('www.kuluttajariita.fi', 'https://www.kuluttajariita.fi'),
            ').',
          ],
        ),
      ],
    },
    {
      id: 'peruuttaminen',
      heading: 'Kotivalo Plussan oston peruuttaminen',
      blocks: [
        p(strong('Peruuttamisoikeus')),
        p(
          'Teillä on oikeus peruuttaa tämä sopimus 14 päivän kuluessa syytä ilmoittamatta.',
        ),
        p(
          'Peruuttamisen määräaika päättyy 14 päivän kuluttua sopimuksen tekemisestä.',
        ),
        p(
          'Peruuttamisoikeuden käyttämiseksi teidän on ilmoitettava meille (',
          seller,
          ', ',
          support,
          ') päätöksestänne peruuttaa sopimus yksiselitteisellä tavalla (esimerkiksi kirjeellä postitse tai sähköpostilla). Voitte käyttää liitteenä olevaa peruuttamislomaketta, mutta sen käyttö ei ole pakollista.',
        ),
        p(
          'Voitte käyttää peruuttamisoikeuttanne myös verkossa osoitteessa ',
          link('kotivalo.app/account', '/account'),
          ' (tilisivulla kohdassa Peruuta osto). Jos käytätte tätä verkkotoimintoa, lähetämme teille ilman aiheetonta viivytystä pysyvällä välineellä (esim. sähköpostitse) peruuttamisen vastaanottamista koskevan ilmoituksen, jossa mainitaan peruutuksen sisältö ja sen toimituspäivä ja -aika.',
        ),
        p(
          'Peruuttamisen määräajan noudattamiseksi riittää, että lähetätte ilmoituksenne peruuttamisoikeuden käytöstä ennen peruuttamisajan päättymistä.',
        ),
        p(strong('Peruuttamisen vaikutukset')),
        p(
          'Jos peruutatte tämän sopimuksen, palautamme teille kaikki teiltä saamamme suoritukset, myös toimituskustannukset (paitsi lisäkustannuksia siitä, että olette valinnut tarjoamastamme edullisimmasta vakiotoimitustavasta poikkeavan toimitustavan), viivytyksettä ja joka tapauksessa viimeistään 14 päivän kuluttua peruuttamisilmoituksen saatuamme. Suoritamme palautuksen sillä maksutavalla, jota olette käyttänyt alkuperäisessä liiketoimessa, ellette ole nimenomaisesti suostunut muuhun, ja joka tapauksessa siten, että teille ei aiheudu suoritusten palauttamisesta kustannuksia.',
        ),
        withdrawalFormBlock,
      ],
    },
    {
      heading: 'Palvelun päättyminen',
      blocks: [
        p(
          'Jos palvelu lopetetaan, siitä ilmoitetaan sähköpostilla vähintään 30 päivää etukäteen, jotta ehdit ladata tietosi. Voit lopettaa käytön milloin tahansa poistamalla tilisi.',
        ),
      ],
    },
    {
      heading: 'Muiden henkilöiden tiedot (henkilötietojen käsittely)',
      blocks: [
        p(
          'Tämä kohta on EU:n yleisen tietosuoja-asetuksen 28 artiklan mukainen sopimus henkilötietojen käsittelystä. Se koskee tietoja, joita tallennat muista ihmisistä, kuten vuokralaisistasi: nimet, yhteystiedot, vuokrasuhteiden tiedot ja dokumentit.',
        ),
        ul(
          [
            strong('Rekisterinpitäjä olet sinä.'),
            ' Päätät, mitä tietoja tallennat ja kuinka kauan säilytät ne. Tallenna vain tarpeellinen: esimerkiksi vuokralaisen puhelinnumero ja sähköposti vain, jos käytät niitä. Vuokrasopimuksessa on yleensä vuokralaisen henkilötunnus.',
          ],
          [
            strong('Säilytys.'),
            ' Suosittelemme säilyttämään vuokrasuhteen tiedot noin kuusi vuotta vuokrasuhteen päättymisestä, koska verottaja voi tarkastaa verotuksen sen ajan. Kotivalo säilyttää tiedot, kunnes poistat ne, asunnon tai tilisi.',
          ],
          [
            strong('Näkyvyys.'),
            ' Asunnon tiedot ja dokumentit näkyvät kaikille, joiden kanssa asunto on jaettu, myös jäsenille, joiden omistusosuus on 0 %.',
          ],
          [
            strong('Kirjausoikeus.'),
            ' Omistaja voi antaa jäsenelle kirjausoikeuden. Tällainen jäsen kirjaa asunnon tietoja, myös vuokralaisten tietoja, omistajien puolesta, ja rekisterinpitäjinä pysyvät omistajat.',
          ],
          [
            strong('Kotivalo käsittelee tietoja'),
            ' vain palvelun tarjoamiseksi sinulle ja kirjallisten ohjeidesi mukaisesti, joita nämä ehdot ja sovelluksen toiminnot ovat. Ylläpitäjä on sitoutunut pitämään tiedot luottamuksellisina.',
          ],
          [
            strong('Alihankkijat.'),
            ' Kotivalo käyttää ',
            link('tietosuojaselosteessa', '/privacy'),
            ' nimettyjä palveluntarjoajia (Cloudflare, Resend ja Mistral AI). Vuokralaisten tiedot tallentuvat Cloudflaren EU:ssa sijaitsevaan tietokantaan ja tiedostosäilöön. Uusista alihankkijoista ilmoitetaan ehtojen uudella versiolla, ja voit vastustaa muutosta poistamalla tilisi.',
          ],
          [
            strong('Turvallisuus.'),
            ' Tiedot siirretään salattuina, tiedostot ovat yksityisiä ja niihin pääsee vain kirjautunut käyttäjä, jolla on pääsy asuntoon.',
          ],
          [
            strong('Avustaminen.'),
            ' Voit vastata vuokralaisen pyyntöihin itse: korjata ja poistaa tiedot sovelluksessa ja ladata ne tilisivulta. Kotivalo avustaa muissa pyynnöissä ja ilmoittaa sinulle ilman aiheetonta viivytystä tietoturvaloukkauksesta, joka koskee tallentamiasi tietoja.',
          ],
          [
            strong('Päättyminen.'),
            ' Kun poistat asunnon, sen tiedot poistetaan. Kun poistat tilisi, poistetaan ne asunnot, joita kukaan muu ei ole omistanut; muissa asunnoissa tiedot jäävät muille omistajille. Poistetut tiedot poistuvat varmuuskopioista 30 päivän kuluessa.',
          ],
        ),
      ],
    },
    {
      heading: 'Ehtojen muuttaminen',
      blocks: [
        p(
          'Ehtojen uusi versio näytetään sinulle hyväksyttäväksi, kun seuraavan kerran käytät palvelua. Jos et hyväksy sitä, voit edelleen ladata tietosi ja poistaa tilisi.',
        ),
      ],
    },
    {
      heading: 'Sovellettava laki',
      blocks: [p('Ehtoihin sovelletaan Suomen lakia.')],
    },
  ],
}
