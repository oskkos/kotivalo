import { em, link, p, strong, support, ul, type LegalDocument } from './types'

const OMBUDSMAN = link('tietosuoja.fi', 'https://tietosuoja.fi')

export const privacySv: LegalDocument = {
  title: 'Dataskyddsbeskrivning',
  intro: [
    'Den här beskrivningen förklarar hur Kotivalo behandlar dina personuppgifter. Originalspråket är finska; den svenska och den engelska versionen är översättningar.',
  ],
  sections: [
    {
      heading: 'Personuppgiftsansvarig',
      blocks: [
        p(
          'Kotivalo drivs av Oskari Kosonen som privatperson. Frågor och begäranden om dataskydd: ',
          support,
          '.',
        ),
      ],
    },
    {
      heading: 'Vilka uppgifter vi behandlar och varför',
      blocks: [
        p(
          strong('Användarkonto.'),
          ' Din e-postadress, det namn du ger dig själv, språk och utseende samt när kontot skapades. Du loggar in med e-postadressen, och ditt namn syns för dem som du delar en bostad med. Grund: att tillhandahålla tjänsten enligt användarvillkoren (avtal).',
        ),
        p(
          strong('Inloggning.'),
          ' Engångskoder för inloggning och radering samt sessioner. I en session lagras en webbläsaridentifierare, inte en IP-adress. IP-adressen används för att begränsa kodbegäranden och webbläsarens felrapporter. Grund: avtal samt berättigat intresse av att skydda tjänsten mot missbruk.',
        ),
        p(
          strong('Bostädernas uppgifter.'),
          ' Bostäder, ägarandelar, avgifter, poster och kvitton, hyresförhållanden, hyresbetalningar, hyresgarantier och dokument som du själv sparar. Grund: avtal. Personuppgifter om andra människor som du sparar, till exempel hyresgäster, behandlas i avsnittet ',
          em('Hyresgästernas uppgifter'),
          '.',
        ),
        p(
          strong('E-post.'),
          ' Kotivalo skickar inloggningskoder, bekräftelsekoder för radering av konto och inbjudningar att dela en bostad. I inbjudan syns avsändarens namn och e-postadress. Grund: avtal; för mottagaren av en inbjudan avsändarens berättigade intresse av att dela bostaden.',
        ),
        p(
          strong('Loggar.'),
          ' Tjänsten loggar händelser för att felsöka. I loggarna lagras användarens identifierare (ett slumpmässigt id), inte namn, e-postadress eller belopp. Grund: berättigat intresse av att hålla tjänsten fungerande och säker.',
        ),
        p(
          strong('Kakor.'),
          ' Kotivalo använder bara kakor som är nödvändiga för funktionen: inloggning, språk och utseende. Det finns ingen analys eller reklam.',
        ),
      ],
    },
    {
      heading: 'Hur länge uppgifterna sparas',
      blocks: [
        ul(
          [
            'Användarkontot och bostädernas uppgifter sparas tills du raderar dem eller ditt konto. När du raderar ditt konto raderas ditt namn och din e-postadress. I bostäder som blir kvar hos andra ägare finns dina poster kvar och visas under namnet ',
            em('Raderad användare'),
            '.',
          ],
          [
            'En session upphör efter 30 dagars inaktivitet eller när du loggar ut. En inloggningskod gäller i 10 minuter. Föråldrade sessioner och koder raderas inom ett dygn.',
          ],
          [
            'IP-adresser som används för begränsning raderas senast efter två dygn.',
          ],
          ['Föråldrade inbjudningar raderas inom ett dygn.'],
          ['Loggar sparas i 7 dagar.'],
          [
            'Säkerhetskopior sparas i 30 dagar. Uppgifter som raderats i appen försvinner alltså helt senast efter 30 dagar.',
          ],
          ['Resend sparar skickade e-postmeddelanden i 30 dagar.'],
        ),
      ],
    },
    {
      heading: 'Vem som behandlar uppgifterna',
      blocks: [
        p(
          'Följande tjänsteleverantörer behandlar uppgifter för Kotivalos räkning:',
        ),
        ul(
          [
            strong('Cloudflare, Inc.'),
            ': appens servrar, databas, filer, säkerhetskopior och loggar. Databasen, filerna och säkerhetskopiorna finns i EU.',
          ],
          [
            strong('Resend, Inc.'),
            ': utskick av e-post. Mottagarens adress och meddelandets innehåll lagras i USA.',
          ],
        ),
        p(
          'Uppgifter överförs till USA med stöd av ramverket för dataskydd mellan EU och USA (Data Privacy Framework); båda företagen har anslutit sig till det. Som reserv gäller Europeiska kommissionens standardavtalsklausuler.',
        ),
        p(
          'Bostadens uppgifter syns för alla som du har delat bostaden med. Uppgifterna säljs inte och lämnas inte ut till andra.',
        ),
      ],
    },
    {
      heading: 'Dina rättigheter',
      blocks: [
        ul(
          [
            strong('Tillgång till uppgifter:'),
            ' du kan ladda ned alla dina uppgifter under ',
            em('Ladda ned uppgifterna'),
            ' på kontosidan.',
          ],
          [
            strong('Radering:'),
            ' du kan radera ditt konto under ',
            em('Radera konto'),
            ' på kontosidan.',
          ],
          [
            strong('Rättelse:'),
            ' du kan ändra ditt namn och de uppgifter du har sparat i appen.',
          ],
          [
            strong('Andra begäranden'),
            ' (till exempel begränsning eller invändning mot behandling): skriv till ',
            support,
            '. Vi svarar inom en månad.',
          ],
          [
            strong('Klagomål:'),
            ' du kan lämna in ett klagomål till dataombudsmannen (',
            OMBUDSMAN,
            ') om du anser att dina uppgifter behandlas i strid med lagen.',
          ],
        ),
      ],
    },
    {
      heading: 'Hyresgästernas uppgifter',
      blocks: [
        p(
          'När du sparar en hyresgästs namn, kontaktuppgifter eller hyresavtal i Kotivalo är du själv personuppgiftsansvarig för uppgifterna, och Kotivalo behandlar dem för din räkning enligt ',
          link('användarvillkoren', '/terms'),
          '. Hyresgästen kan begära sina uppgifter av dig. Du kan rätta och radera hyresgästens uppgifter i appen.',
        ),
      ],
    },
    {
      heading: 'Ändringar',
      blocks: [
        p(
          'Vi meddelar ändringar i beskrivningen på den här sidan med uppdateringsdatum.',
        ),
      ],
    },
  ],
}
