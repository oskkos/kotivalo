import { link, p, strong, support, ul, type LegalDocument } from './types'

export const termsSv: LegalDocument = {
  title: 'Användarvillkor',
  intro: [
    'Originalspråket för villkoren är finska; den svenska och den engelska versionen är översättningar.',
  ],
  sections: [
    {
      heading: 'Tjänsten',
      blocks: [
        p(
          'Kotivalo är ett hjälpmedel för hyresvärdar för att följa bostäder, hyresförhållanden, inkomster och utgifter. Tjänsten drivs av Oskari Kosonen (FO-nummer 3675431-4, ',
          support,
          '). Tjänsten har en gratisversion och det mer omfattande Kotivalo Plus.',
        ),
      ],
    },
    {
      heading: 'Gratisversionen och Kotivalo Plus',
      blocks: [
        p(
          'I gratisversionen kan du föra in uppgifter för en bostad, och kvitton och dokument kan ta sammanlagt 100 MB. Arkiverade bostäder och bostäder som någons Kotivalo Plus omfattar räknas inte. Kotivalo Plus har ingen gräns för antalet bostäder och 5 GB lagringsutrymme. Kotivalo Plus omfattar alla bostäder som innehavaren äger en andel av, också för de andra ägarna.',
        ),
        p(
          'Om du överskrider gratisversionens gränser, till exempel när Kotivalo Plus upphör, blir de andra bostäderna skrivskyddade: deras uppgifter, siffrorna för blankett 7H och nedladdningen av uppgifterna fungerar, men du kan inte föra in något nytt för dem. Nya filer kan inte sparas förrän det finns utrymme. Ingenting raderas.',
        ),
      ],
    },
    {
      heading: 'Användarkonto',
      blocks: [
        p(
          'Du loggar in med en kod som skickas till din e-post. Se till att ingen annan kommer åt din e-post. Ditt namn syns för dem som du delar en bostad med.',
        ),
        p(
          'Administratören kan stänga ett konto som används för att missbruka tjänsten, till exempel för att skicka skräppost med inbjudningar eller för att överbelasta tjänsten.',
        ),
      ],
    },
    {
      heading: 'Skatteberäkningar',
      blocks: [
        p(
          'De siffror som Kotivalo räknar fram, till exempel siffrorna för blankett 7H och skatteuppskattningen, är ett hjälpmedel. De bygger på de uppgifter du har sparat och på Kotivalos tolkning av skattereglerna. Du ansvarar själv för din skattedeklaration: kontrollera siffrorna innan du lämnar in dem.',
        ),
      ],
    },
    {
      heading: 'Läsning av kvitton och vederlagsfakturor',
      blocks: [
        p(
          'Kotivalo Plus kan läsa kvitton, fakturor och bostadsbolagets dokument med AI och föreslå värden, till exempel registreringens belopp, datum och kategori eller ändringar i bostadens vederlag. Förslaget är ett hjälpmedel: kontrollera uppgifterna innan du sparar eller godkänner dem.',
        ),
      ],
    },
    {
      heading: 'Skattefrågor',
      blocks: [
        p(
          'Kotivalo Plus kan svara på skattefrågor med AI utifrån Skatteförvaltningens anvisningar. Ett svar kan vara fel eller ofullständigt, och det är ingen skatterådgivning. Kontrollera svaret i Skatteförvaltningens anvisning innan du förlitar dig på det.',
        ),
      ],
    },
    {
      heading: 'Ansvar',
      blocks: [
        p(
          'Tjänsten tillhandahålls i befintligt skick, utan garanti för att den fungerar, är tillgänglig eller är felfri. Administratören ansvarar inte för skador som beror på användningen av tjänsten eller på att tjänsten inte är tillgänglig, om inte tvingande lagstiftning kräver något annat. Ladda ned dina uppgifter regelbundet från kontosidan om du vill ha en egen kopia.',
        ),
      ],
    },
    {
      heading: 'När tjänsten upphör',
      blocks: [
        p(
          'Om tjänsten läggs ned meddelas det per e-post minst 30 dagar i förväg, så att du hinner ladda ned dina uppgifter. Du kan sluta använda tjänsten när som helst genom att radera ditt konto.',
        ),
      ],
    },
    {
      heading: 'Andra personers uppgifter (behandling av personuppgifter)',
      blocks: [
        p(
          'Det här avsnittet är ett avtal om behandling av personuppgifter enligt artikel 28 i EU:s dataskyddsförordning. Det gäller uppgifter som du sparar om andra människor, till exempel dina hyresgäster: namn, kontaktuppgifter, uppgifter om hyresförhållanden och dokument.',
        ),
        ul(
          [
            strong('Personuppgiftsansvarig är du.'),
            ' Du bestämmer vilka uppgifter du sparar och hur länge du behåller dem. Spara bara det som behövs: till exempel hyresgästens telefonnummer och e-post bara om du använder dem. Ett hyresavtal innehåller vanligen hyresgästens personbeteckning.',
          ],
          [
            strong('Lagring.'),
            ' Vi rekommenderar att du sparar uppgifterna om ett hyresförhållande i ungefär sex år efter att det har upphört, eftersom Skatteförvaltningen kan granska beskattningen under den tiden. Kotivalo sparar uppgifterna tills du raderar dem, bostaden eller ditt konto.',
          ],
          [
            strong('Synlighet.'),
            ' Bostadens uppgifter och dokument syns för alla som bostaden har delats med, också för medlemmar med 0 % ägarandel.',
          ],
          [
            strong('Registreringsrätt.'),
            ' En ägare kan ge en medlem registreringsrätt. En sådan medlem registrerar bostadens uppgifter, också hyresgästernas uppgifter, för ägarnas räkning, och ägarna förblir personuppgiftsansvariga.',
          ],
          [
            strong('Kotivalo behandlar uppgifterna'),
            ' bara för att tillhandahålla tjänsten åt dig och enligt dina skriftliga instruktioner, som är dessa villkor och appens funktioner. Administratören har förbundit sig att hålla uppgifterna konfidentiella.',
          ],
          [
            strong('Underleverantörer.'),
            ' Kotivalo använder de tjänsteleverantörer som nämns i ',
            link('dataskyddsbeskrivningen', '/privacy'),
            ' (Cloudflare och Resend). Hyresgästernas uppgifter lagras i Cloudflares databas och fillagring i EU. Nya underleverantörer meddelas med en ny version av villkoren, och du kan invända mot ändringen genom att radera ditt konto.',
          ],
          [
            strong('Säkerhet.'),
            ' Uppgifterna överförs krypterade, filerna är privata och nås bara av en inloggad användare som har åtkomst till bostaden.',
          ],
          [
            strong('Bistånd.'),
            ' Du kan själv svara på hyresgästens begäranden: rätta och radera uppgifter i appen och ladda ned dem från kontosidan. Kotivalo biträder vid andra begäranden och meddelar dig utan onödigt dröjsmål om en personuppgiftsincident som gäller de uppgifter du har sparat.',
          ],
          [
            strong('Upphörande.'),
            ' När du raderar en bostad raderas dess uppgifter. När du raderar ditt konto raderas de bostäder som ingen annan har ägt; i andra bostäder blir uppgifterna kvar hos de andra ägarna. Raderade uppgifter försvinner ur säkerhetskopiorna inom 30 dagar.',
          ],
        ),
      ],
    },
    {
      heading: 'Ändring av villkoren',
      blocks: [
        p(
          'En ny version av villkoren visas för dig för godkännande nästa gång du använder tjänsten. Om du inte godkänner den kan du fortfarande ladda ned dina uppgifter och radera ditt konto.',
        ),
      ],
    },
    {
      heading: 'Tillämplig lag',
      blocks: [p('På villkoren tillämpas finsk lag.')],
    },
  ],
}
