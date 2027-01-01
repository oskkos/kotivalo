import { em, link, p, strong, support, ul, type LegalDocument } from './types'

const OMBUDSMAN = link('tietosuoja.fi', 'https://tietosuoja.fi')
const DPF = link(
  'dataprivacyframework.gov',
  'https://www.dataprivacyframework.gov/list',
)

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
          'Kotivalo drivs av Oskari Kosonen (FO-nummer 3675431-4). Frågor och begäranden om dataskydd: ',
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
          ' Din e-postadress, det namn du ger dig själv, språk och utseende samt när kontot skapades. Du loggar in med e-postadressen, och ditt namn syns för dem som du delar en bostad med. Dessutom sparas vilken av appens nyheter du senast har sett, så att Kotivalo vet om det finns något nytt för dig. Grund: att tillhandahålla tjänsten enligt användarvillkoren (avtal).',
        ),
        p(
          strong('Inloggning.'),
          ' Engångskoder för inloggning, radering och byte av e-postadress samt sessioner. När du byter e-postadress sparas koden till den nya adressen tillsammans med adressen tills koden förfaller. I en session lagras en webbläsaridentifierare, inte en IP-adress. IP-adressen används för att begränsa kodbegäranden och webbläsarens felrapporter. Grund: avtal samt berättigat intresse av att skydda tjänsten mot missbruk.',
        ),
        p(
          strong('Bostädernas uppgifter.'),
          ' Bostäder, ägarandelar, avgifter, poster och kvitton, hyresförhållanden, hyresbetalningar, hyresgarantier och dokument som du själv sparar. Grund: avtal. Personuppgifter om andra människor som du sparar, till exempel hyresgäster, behandlas i avsnittet ',
          em('Hyresgästernas uppgifter'),
          '.',
        ),
        p(
          strong('Husets kontaktuppgifter och anteckningar.'),
          ' Bostadens kontaktuppgifter till fastighetsskötsel, disponent och andra (namn, telefonnummer, e-postadress, webbplats och adress till felanmälan) samt korta anteckningar om bastuturer, tvättstuga, avfallshantering och parkering. En kontaktuppgift kan nämna en kontaktperson med telefonnummer och e-postadress. De syns för alla som har tillgång till bostaden. Grund: avtal.',
        ),
        p(
          strong('Kotivalo Plus.'),
          ' Om du har Kotivalo Plus och när det beviljades, när ett tidsbegränsat Plus upphör samt vilken av dina bostäder som är den aktiva bostaden i gratisversionen. De avgör vilka bostäder du kan föra in uppgifter för och hur mycket lagringsutrymme du har. Dessutom om dina kvitton och vederlagsfakturor läses med AI (förvalt på); du kan ändra valet i formuläret för en ny utgift och ett nytt dokument. Grund: avtal.',
        ),
        p(
          strong('Köp av Kotivalo Plus.'),
          ' När du köper Kotivalo Plus sparar vi prenumerationens koder i betaltjänsten, status, pris, faktureringsintervall, datumen för perioden och för när prenumerationen upphör samt tidpunkterna för en eventuell ångring och återbetalning. Kortuppgifterna ger du direkt till betaltjänsten, och Kotivalo ser dem inte. Grund: avtal. För bokföringen sparar vi verifikationerna över köp och återbetalningar. Grund: lagstadgad skyldighet.',
        ),
        p(
          strong('Läsningar av husbolagets handlingar.'),
          ' När Kotivalo Plus läser en av husbolagets handlingar (en vederlagsfaktura eller ett vederlagsmeddelande, ett meddelande, en kallelse till bolagsstämma, ett protokoll eller en bokslutshandling) sparar vi läsningen tillsammans med dokumentet: handlingens bolag och bostadsbeteckning, dess kategori, perioderna, radernas namn och belopp, behandlingen av finansieringsvederlaget och meningen som den lästes från samt de korrigeringar du gör. Till läsningen hör handlingens sammanfattning och de datum den nämner samt dina korrigeringar av dem; sammanfattningen kan nämna personer, trots att AI:n har ombetts utelämna namn. Vi sparar också de namn du har kopplat till bostadens vederlag, så att nästa faktura känns igen. De syns för dem som får föra in bostadens uppgifter. Handlingens fil skickas för läsning så fort du väljer den på dokumentets formulär, också om du inte sparar dokumentet. När läsningen är klar håller webbläsaren den förseglad i högst 24 timmar, och den sparas först när du sparar dokumentet; en förseglad läsning sparas inte på servern. Grund: avtal (en funktion i Kotivalo Plus).',
        ),
        p(
          strong('Registreringsrätt.'),
          ' Om du som medlem har registreringsrätt för en bostad som delats med dig och när den gavs. Den avgör om du kan registrera bostadens uppgifter. Den syns för alla som har åtkomst till bostaden. Grund: avtal.',
        ),
        p(
          strong('Påminnelser.'),
          ' Om valet påminnelser per e-post är påslaget (förvalt) och en post över redan skickade påminnelser: till vem, om vilken bostad, vilken sorts påminnelse och vad den gällde, och när den skickades. Posten ser till att samma påminnelse inte skickas två gånger. Grund: avtal.',
        ),
        p(
          strong('Påminnelser som aviseringar.'),
          ' När du slår på aviseringar på en enhet sparar vi prenumerationen som webbläsarens aviseringstjänst ger: adressen som aviseringen levereras till, dess krypteringsnycklar och när den slogs på. Över skickade påminnelseaviseringar förs en likadan post som över påminnelser per e-post. Grund: avtal.',
        ),
        p(
          strong('Aviseringar om ändringar.'),
          ' Aviseringen om en ändring skickas till de enheter där aviseringar är på. Över skickade aviseringar om ändringar förs ingen post. Grund: avtal.',
        ),
        p(
          strong('Ändringshistorik.'),
          ' När en bostad som Kotivalo Plus täcker ändras sparar vi vem som gjorde ändringen, vilken sorts ändring det var, vilken post den gällde (som ett id) och när. Belopp, namn eller annan text sparas inte: de läses ur bostadens nuvarande uppgifter när ändringen visas. Ändringarna syns för alla som har åtkomst till bostaden, med namnet på den som gjorde dem eller som Du. Grund: avtal (en funktion i Kotivalo Plus).',
        ),
        p(
          strong('Hyreskonto och referensnummer.'),
          ' För hyresfakturan i Kotivalo Plus sparar vi för hyresförhållandet kontot som hyran betalas till (IBAN), kontoinnehavarens namn och hyresförhållandets referensnummer. De syns för alla med tillgång till bostaden och skrivs ut på hyresfakturorna som du ger hyresgästen. Fakturan ritas i din webbläsare och sparas inte. Grund: avtal (en funktion i Kotivalo Plus).',
        ),
        p(
          strong('E-post.'),
          ' Kotivalo skickar inloggningskoder, bekräftelsekoder för radering av konto, koder för byte av e-postadress, ett meddelande till den gamla adressen om att e-postadressen har bytts (där den nya adressen syns), inbjudningar att dela en bostad, påminnelser inom Kotivalo Plus samt bekräftelser på prenumerationen på Kotivalo Plus och på att du har ångrat köpet. I inbjudan syns avsändarens namn och e-postadress. Mottagarens e-postadress får vi av avsändaren. En påminnelse visar bostadens adress, hyresgästens namn, belopp och datum: sen hyra, ett hyresförhållande som tar slut, en hyresgaranti som inte är återbetald eller skattesäsongens början. Bekräftelsen på prenumerationen visar priset, faktureringsintervallet och prenumerationens datum, och bekräftelsen på att du har ångrat köpet visar namnet du gav i meddelandet, tidpunkten för meddelandet, köpdatumet och priset. Grund: avtal; för mottagaren av en inbjudan avsändarens berättigade intresse av att dela bostaden.',
        ),
        p(
          strong('Loggar.'),
          ' Tjänsten loggar händelser för att felsöka. I loggarna lagras användarens identifierare (ett slumpmässigt id), inte namn, e-postadress eller belopp. Grund: berättigat intresse av att hålla tjänsten fungerande och säker.',
        ),
        p(
          strong('Kakor.'),
          ' Kotivalo använder bara kakor som är nödvändiga för funktionen: inloggning, språk och utseende. Dessutom sparar webbläsaren två saker på din enhet som inte skickas till Kotivalo: dagen då du stängde installationskortet och bostaden du senast valde i formuläret för en ny registrering. Om du väljer språk innan du loggar in kommer webbläsaren ihåg valet tills du loggar in eller stänger fliken, och valet skickas till Kotivalo när du loggar in. Den öppna demon (demo.kotivalo.app) kommer ihåg den valda rollen i en kaka tills du stänger webbläsaren, och det du skriver i demon sparas inte. Det finns ingen analys eller reklam.',
        ),
        p(
          strong('Obligatoriska uppgifter.'),
          ' E-postadressen och namnet behövs för att använda tjänsten: utan dem kan du inte logga in eller använda Kotivalo. Alla andra uppgifter sparar du frivilligt.',
        ),
        p(
          strong('Automatiserade beslut.'),
          ' Kotivalo fattar inga automatiserade beslut om dig och profilerar inte. Skattesiffrorna och skatteuppskattningen är beräkningar som du använder som hjälp.',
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
            'En session upphör efter 30 dagars inaktivitet eller när du loggar ut. Koderna gäller i 10 minuter. Föråldrade sessioner och koder raderas inom ett dygn.',
          ],
          [
            'IP-adresser som används för begränsning raderas senast efter två dygn.',
          ],
          ['Föråldrade inbjudningar raderas inom ett dygn.'],
          ['Loggar sparas i 7 dagar.'],
          [
            'Posten över en skickad påminnelse sparas i 60 dagar från utskicket.',
          ],
          [
            'En enhets aviseringsprenumeration sparas tills du stänger av aviseringarna på enheten, loggar ut på enheten, byter kontots e-postadress på en annan enhet, aviseringstjänsten meddelar att prenumerationen har upphört eller du raderar ditt konto.',
          ],
          [
            'Hyreskontot, kontoinnehavarens namn och referensnumret sparas så länge hyresförhållandet sparas, liksom bostädernas övriga uppgifter.',
          ],
          [
            'Ändringshistoriken sparas i 90 dagar. Ändringar som ett raderat konto har gjort finns kvar i bostädernas historik som Raderad användare under den tiden.',
          ],
          [
            'Husets kontaktuppgifter och anteckningar sparas tills du ändrar eller tar bort dem eller bostaden.',
          ],
          [
            'Läsningen av en av husbolagets handlingar och dess sammanfattning sparas så länge dokumentet finns, och radnamnen du har kopplat till ett vederlag så länge vederlaget finns.',
          ],
          [
            'Uppgifterna om prenumerationen sparas i Kotivalo tills du raderar ditt konto. Verifikationerna över köp och återbetalningar sparas i sex år efter utgången av det år då räkenskapsperioden avslutades, eftersom bokföringslagen kräver det. De finns kvar i betaltjänsten och i Kotivalos bokföring också efter att kontot har raderats.',
          ],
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
            ': utskick av e-post: inloggnings-, raderings- och e-postbytskoder, ett meddelande till den gamla adressen om att e-postadressen har bytts (där den nya adressen syns), inbjudningar, påminnelser med bostadens adress, hyresgästens namn, belopp och datum, bekräftelsen på prenumerationen på Kotivalo Plus med pris, faktureringsintervall och datum samt bekräftelsen på att du har ångrat köpet med namnet du gav i meddelandet, tidpunkten för meddelandet, köpdatumet och priset. Mottagarens adress och meddelandets innehåll lagras i USA.',
          ],
          [
            strong('Mistral AI SAS'),
            ': läsning av ett kvitto, en faktura eller en av husbolagets handlingar i Kotivalo Plus. Till tjänsten skickas filens bild eller PDF, som kan visa namn, adresser och de sista siffrorna i ett betalkort. Tjänsten behandlar den i datacenter i EU eller EES, sparar den inte efter läsningen och använder den inte för att träna modeller. Även för att svara på en skattefråga i Kotivalo Plus: frågans text skickas som den är, på samma villkor. Kotivalo sparar varken frågan eller svaret.',
          ],
          [
            strong('Stripe Payments Europe, Limited'),
            ' (Irland): betalningar, prenumerationer, kvitton och återbetalningar för Kotivalo Plus. Till tjänsten skickas din e-postadress, ditt språk och din slumpmässiga användarkod när du går till betalningen, och din nya e-postadress om du byter adress senare. Kortuppgifterna ger du på Stripes sida. Stripe behandlar uppgifterna för Kotivalos räkning och som självständig personuppgiftsansvarig när bolaget förhindrar bedrägerier, uppfyller sina lagstadgade skyldigheter och förmedlar betalningen till bankerna. Uppgifter överförs också till USA.',
          ],
        ),
        p(
          'Uppgifter överförs till USA med stöd av ramverket för dataskydd mellan EU och USA (Data Privacy Framework); Cloudflare, Resend och Stripe har anslutit sig till det. Som reserv gäller Europeiska kommissionens standardavtalsklausuler. Vissa av Mistral AI:s egna underbiträden, till exempel säkerhetstjänster, kan finnas utanför EES; överföringarna grundar sig då på Europeiska kommissionens beslut om adekvat skyddsnivå eller på standardavtalsklausulerna.',
        ),
        p(
          'Att företagen har anslutit sig kan du kontrollera i ramverkets förteckning (',
          DPF,
          '). En kopia av standardavtalsklausulerna får du genom att skriva till ',
          support,
          '.',
        ),
        p(
          strong('Webbläsarens aviseringstjänst.'),
          ' Om du slår på aviseringar på en enhet går aviseringen via aviseringstjänsten hos din webbläsares tillverkare (Google, Apple, Mozilla eller Microsoft). Aviseringen är krypterad så att tjänsten inte kan läsa den. På enheten, också på dess låsskärm, visar en påminnelse påminnelsens typ och bostadens adress, inga namn eller belopp. När du ändrar en bostads uppgifter får de andra som har åtkomst till bostaden en avisering om ändringen: den visar ditt namn, ändringens typ och bostadens adress, också på deras låsskärm, men inga belopp och inte hyresgästens namn.',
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
            ' du kan ladda ner de uppgifter du har sparat under ',
            em('Ladda ner uppgifterna'),
            ' på kontosidan. En kopia av dina övriga uppgifter, till exempel sessioner, får du genom att skriva till ',
            support,
            '.',
          ],
          [
            strong('Dataportabilitet:'),
            ' ',
            em('Ladda ner uppgifterna'),
            ' ger dina uppgifter som tabeller och filer som du kan använda i andra tjänster.',
          ],
          [
            strong('Rättelse:'),
            ' du kan ändra ditt namn och din e-postadress på kontosidan och de uppgifter du har sparat i appen.',
          ],
          [
            strong('Radering:'),
            ' du kan radera ditt konto under ',
            em('Radera konto'),
            ' på kontosidan.',
          ],
          [strong('Begränsning av behandling:'), ' skriv till ', support, '.'],
          [
            strong('Klagomål:'),
            ' du kan lämna in ett klagomål till dataombudsmannen (',
            OMBUDSMAN,
            ') om du anser att dina uppgifter behandlas i strid med lagen.',
          ],
        ),
        p('Vi svarar på begäranden inom en månad.'),
      ],
    },
    {
      heading: 'Rätt att invända mot behandling',
      blocks: [
        p(
          'Du kan när som helst invända mot behandling som grundar sig på berättigat intresse: begränsningen av kodbegäranden och felrapporter, loggar och inbjudningar. Skriv till ',
          support,
          '. Vi slutar med behandlingen om det inte finns tungt vägande skäl att fortsätta, till exempel att skydda tjänsten mot missbruk.',
        ),
      ],
    },
    {
      heading: 'Risker med behandlingen',
      blocks: [
        ul(
          [
            'Den som kommer åt din e-post kan logga in på ditt konto. Skydda din e-post med ett starkt lösenord och tvåstegsverifiering.',
          ],
          [
            'Alla som du delar en bostad med ser dess uppgifter och dokument, även medlemmar vars ägarandel är 0 %. Dela bostaden bara med dem som ska se dem.',
          ],
          [
            'Hyresavtal innehåller ofta personbeteckningar. Om någon obehörigen kommer åt ditt konto kan de röjas.',
          ],
          [
            'Kotivalo drivs av en person. Förbindelserna är krypterade, filerna privata och uppgifterna säkerhetskopieras dagligen, men fel eller personuppgiftsincidenter kan inte helt uteslutas. Vi meddelar utan onödigt dröjsmål om en personuppgiftsincident som hotar dina rättigheter.',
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
          'Vi meddelar ändringar i beskrivningen på den här sidan med uppdateringsdatum. Om väsentliga ändringar, till exempel en ny tjänsteleverantör eller ett nytt ändamål, meddelar vi dessutom per e-post innan de träder i kraft.',
        ),
      ],
    },
  ],
}
