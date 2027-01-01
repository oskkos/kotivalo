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
          'Gratisversionen tillhandahålls i befintligt skick, utan garanti för att den fungerar, är tillgänglig eller är felfri. Administratören ansvarar inte för skador som beror på användningen av gratisversionen eller på att den inte är tillgänglig, om inte tvingande lagstiftning kräver annat.',
        ),
        p(
          'För Kotivalo Plus gäller ett lagstadgat ansvar för fel. Det beskrivs i försäljningsvillkoren för Kotivalo Plus.',
        ),
        p(
          'Ladda regelbundet ner dina uppgifter på kontosidan om du vill ha en egen kopia av dem.',
        ),
      ],
    },
    {
      id: 'myyntiehdot',
      heading: 'Försäljningsvillkor för Kotivalo Plus',
      blocks: [
        p(
          'Dessa villkor gäller köp av Kotivalo Plus. De övriga användarvillkoren gäller också för Plus.',
        ),
        ul(
          [strong('Säljare.'), ' ', seller, ', ', support, '.'],
          [
            strong('Vad du köper.'),
            ' Vad som ingår i Kotivalo Plus och vilka användningsgränser som gäller anges på köpsidan och i bekräftelsen på prenumerationen. Du får tillgång till Plus när betalningen har bekräftats. Kotivalo fungerar i en uppdaterad webbläsare och kräver internetanslutning.',
          ],
          [
            strong('Pris.'),
            ' Priset är det som visas på köpsidan och i bekräftelsen på prenumerationen. Priset för en betald period ändras inte.',
          ],
          [
            strong('Ändring av priset.'),
            ' Säljaren får höja priset för en gällande prenumeration endast om kostnaderna för att tillhandahålla Kotivalo Plus stiger: priserna för server-, AI-, e-post- eller betaltjänster, eller mervärdesskatten eller någon annan skatt på försäljningen. Höjningen får vara högst lika stor som kostnadsökningen och högst 10\u00a0% per år. Om dessa kostnader sjunker väsentligt, sänks priset i motsvarande mån. Ändringen och orsaken till den meddelas per e-post minst en månad innan den träder i kraft, och det nya priset debiteras tidigast vid följande förnyelse. Om du inte godkänner det nya priset kan du avsluta prenumerationen före det.',
          ],
          [
            strong('Betalning.'),
            ' Du betalar i förskott med kort, för ett år eller en månad åt gången. Betalningen sköts av Stripe. När prenumerationen förnyas debiteras betalningen från samma kort. Om debiteringen misslyckas görs nya försök, och du har Plus under den tiden. Om betalningen inte heller då lyckas, upphör prenumerationen.',
          ],
          [
            strong('Giltighetstid och uppsägning.'),
            ' Prenumerationen fortsätter tills du avslutar den. Du kan avsluta den när som helst på kontosidan, och du har Plus till slutet av den betalda perioden. När du själv avslutar prenumerationen återbetalas inte den oanvända tiden. Om du raderar ditt konto upphör prenumerationen genast.',
          ],
          [
            strong('Ångerrätt.'),
            ' Du kan ångra köpet inom 14 dagar utan att ange någon orsak och får då hela betalningen tillbaka. Anvisningen och blanketten finns i ',
            link('följande avsnitt', '#peruuttaminen'),
            '.',
          ],
          [
            strong('Fel.'),
            ' Säljaren har ett lagstadgat ansvar för fel i den digitala tjänsten. Om Plus inte fungerar så som har utlovats, skriv till ',
            support,
            '. Du har rätt att kräva att felet avhjälps. Om felet inte avhjälps kan du enligt lag kräva prisavdrag eller häva avtalet. Du kan också ha rätt till skadestånd.',
          ],
          [
            strong('Ändringar av tjänsten.'),
            ' Kotivalo Plus kan ändras om lagen, ett myndighetsbeslut eller en myndighetsanvisning kräver det, om det behövs för datasäkerheten eller för att förhindra missbruk, om en tjänsteleverantör eller informationskälla som en funktion behöver ändras eller upphör, eller när en funktion förbättras eller ersätts med en motsvarande. De dagliga användningsgränserna för AI-funktionerna kan sänkas om kostnaderna för att använda AI stiger väsentligt. Ändringen medför inga kostnader för dig, och den meddelas i appen. Om ändringen försämrar din användning mer än i ringa mån, meddelar vi dig om den per e-post minst 30 dagar i förväg. Då kan du häva avtalet inom 30 dagar från meddelandet eller ändringen, beroende på vilket som är senare.',
          ],
          [
            strong('Ändringar av villkoren.'),
            ' Om du inte godkänner en ny version av användarvillkoren kan du häva avtalet. Skriv i så fall till ',
            support,
            ' innan du raderar ditt konto: vi avslutar prenumerationen och återbetalar priset för den oanvända tiden. Du får återbetalningen också om du redan har raderat ditt konto.',
          ],
          [
            strong('När den oanvända tiden återbetalas.'),
            ' Du får tillbaka priset för den oanvända tiden om du häver avtalet av någon orsak som nämns ovan, om Kotivalo eller Kotivalo Plus läggs ned eller om administratören stänger ditt konto. Nedläggningen meddelas per e-post minst 30 dagar i förväg.',
          ],
          [
            strong('Tvister.'),
            ' Kontakta först ',
            support,
            '. Om saken inte kan lösas får du hjälp av konsumentrådgivningen (',
            link(
              'kkv.fi/sv/konsumentradgivning',
              'https://www.kkv.fi/sv/konsumentarenden/konsumentradgivning/',
            ),
            ') och du kan föra ärendet till konsumenttvistenämnden (',
            link('www.kuluttajariita.fi', 'https://www.kuluttajariita.fi/sv/'),
            ').',
          ],
        ),
      ],
    },
    {
      id: 'peruuttaminen',
      heading: 'Ångra köpet av Kotivalo Plus',
      blocks: [
        p(strong('Ångerrätt')),
        p(
          'Du har rätt att frånträda detta avtal utan att ange något skäl inom 14 dagar.',
        ),
        p('Ångerfristen löper ut 14 dagar efter den dag då avtalet ingicks.'),
        p(
          'Vill du utöva ångerrätten ska du till näringsidkaren skicka (',
          seller,
          ', ',
          support,
          ') ett klart och tydligt meddelande om ditt beslut att frånträda avtalet (t.ex. ett brev avsänt per post eller e-post). Du kan använda den bifogade ångerblanketten, men du måste inte använda den.',
        ),
        p(
          'Du kan också utöva din ångerrätt online på ',
          link('kotivalo.app/account', '/account'),
          ' (på kontosidan under Ångra köpet). Om du använder onlinefunktionen kommer vi att utan onödigt dröjsmål skicka ett mottagningsbevis på frånträdet på ett varaktigt medium (t.ex. via e-post), med information om dess innehåll samt datum och tidpunkt för inlämnandet.',
        ),
        p(
          'För att du ska hinna utöva din ångerrätt i tid räcker det med att du sänder in ditt meddelande om att du tänker utöva ångerrätten innan ångerfristen gått ut.',
        ),
        p(strong('Verkan av utövad ångerrätt')),
        p(
          'Om du frånträder detta avtal kommer vi att betala tillbaka alla betalningar vi fått från dig, bland dem också leveranskostnader (men då räknas inte extra leveranskostnader till följd av att du valt något annat leveranssätt än den billigaste standardleverans vi erbjuder). Återbetalningen kommer att ske utan dröjsmål och i vilket fall som helst senast 14 dagar efter det att vi mottagit meddelandet om frånträde. Vi kommer att använda samma betalningssätt för återbetalningen som du själv har använt vid den ursprungliga transaktionen, om du inte uttryckligen kommit överens med oss om något annat. I vilket fall som helst kommer återbetalningen inte att kosta dig något.',
        ),
        withdrawalFormBlock,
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
            ' (Cloudflare, Resend och Mistral AI). Hyresgästernas uppgifter lagras i Cloudflares databas och fillagring i EU. Nya underleverantörer meddelas med en ny version av villkoren, och du kan invända mot ändringen genom att radera ditt konto.',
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
