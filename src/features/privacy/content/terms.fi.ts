import { link, p, strong, support, ul, type LegalDocument } from './types'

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
          'Palvelu tarjotaan sellaisenaan, ilman takuuta sen toimivuudesta, saatavuudesta tai virheettömyydestä. Ylläpitäjä ei vastaa vahingoista, jotka johtuvat palvelun käytöstä tai siitä, ettei palvelu ole käytettävissä, ellei pakottava lainsäädäntö muuta edellytä. Lataa tietosi säännöllisesti tilisivulta, jos haluat pitää niistä oman kopion.',
        ),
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
            ' nimettyjä palveluntarjoajia (Cloudflare ja Resend). Vuokralaisten tiedot tallentuvat Cloudflaren EU:ssa sijaitsevaan tietokantaan ja tiedostosäilöön. Uusista alihankkijoista ilmoitetaan ehtojen uudella versiolla, ja voit vastustaa muutosta poistamalla tilisi.',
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
