// The ready tax questions in Swedish (openspec: tax-help, "Ready tax
// questions"): the same ids and the same quotes (ready.ts, Finnish) as every
// language. Not yet read by a fluent speaker.
import type { ReadyTexts } from './ready'

export const readySv: ReadyTexts = {
  'deposit-damage': {
    question:
      'Jag återbetalade inte hyresgarantin, eftersom hyresgästen förstörde köket. Betalar jag skatt på den, och kan jag dra av reparationen?',
    answer:
      'En hyresgaranti som inte återbetalas på grund av en skada är skattefri skadeersättning, så du betalar ingen skatt på den. Kostnaderna för reparationen kan du dra av från hyresinkomsten bara till den del de överstiger hyresgarantin och annan ersättning som du fått av hyresgästen. Värdet av ditt eget arbete kan du inte dra av.',
  },
  'deposit-rent': {
    question:
      'Jag använde hyresgarantin för hyra som inte betalats. Är det inkomst?',
    answer:
      'Ja. Hyresgarantin är skattepliktig inkomst till det belopp som du använde för att täcka hyra som blivit obetald. Om du återbetalar hyresgarantin till hyresgästen är den inte din inkomst.',
  },
  'financing-charge': {
    question:
      'Husbolaget fonderar finansieringsvederlaget. Får jag dra av det från hyresinkomsten?',
    answer:
      'Nej. Ett fonderat vederlag är inte avdragbart, utan det läggs till aktiens anskaffningsutgift. Avdragbart är bara ett vederlag som bolaget har bokfört som intäkt, det vill säga intäktsfört. Den uppgiften får du av disponenten.',
  },
  appliance: {
    question:
      'Jag köpte en kyl eller en tvättmaskin till hyresbostaden. Kan jag dra av den på en gång?',
    answer:
      'Det kan du, om anskaffningsutgiften är högst 1 200 euro: då kan utgiften dras av som årlig reparation på en gång. Anskaffningsutgiften för en dyrare apparat dras av som avskrivningar, som är högst 25 procent av apparatens restvärde per år. Avskrivningen görs för varje apparat för sig.',
  },
  'repair-or-improvement': {
    question: 'Är renoveringen en årlig reparation eller en ombyggnad?',
    answer:
      'Vid en årlig reparation sätts bostaden i ett skick som motsvarar det ursprungliga, och utgifterna dras av från hyresinkomsten det år då de betalas. Vid en ombyggnad blir bostaden mer högklassig än förut, till exempel när balkongen glasas in. Ombyggnad av en aktielägenhet kan inte dras av som årlig utgift. Du kan yrka på att den dras av som linjär avskrivning på högst tio år.',
  },
  'before-first-tenant': {
    question:
      'Jag köpte en bostad och renoverade den innan den första hyresgästen flyttade in. Får jag dra av renoveringen som årlig utgift?',
    answer:
      'Nej. Kostnaderna för en renovering som görs genast efter köpet och före uthyrningen läggs till bostadens anskaffningsutgift, även om det är fråga om en årlig reparation. Kostnader för årliga reparationer kan dras av som årliga utgifter när renoveringen görs efter att hyresgästen faktiskt har flyttat in.',
  },
  'own-work': {
    question:
      'Jag målade väggarna i hyresbostaden själv. Kan jag dra av värdet av mitt eget arbete?',
    answer:
      'Nej. Andelen eget arbete är inte avdragbar i något fall. Att måla väggar är en årlig reparation, och utgifter för årliga reparationer dras av från hyresinkomsten det år då de har betalats.',
  },
  furnished: {
    question: 'Jag hyr ut en möblerad tvåa. Hur stort är möbleringsavdraget?',
    answer:
      'Det schablonmässiga avdraget är 60 euro i månaden när en möblerad tvåa eller en större bostad hyrs ut, och 40 euro i månaden för en möblerad etta eller ett rum. Antalet hyresgäster påverkar inte avdraget. Du kan också göra avdraget till beloppet av de faktiska utgifterna.',
  },
  interest: {
    question:
      'Kan jag dra av räntan på lånet för en placeringsbostad från hyresinkomsten?',
    answer:
      'Räntorna dras inte av direkt från hyresinkomsten, utan separat från alla dina kapitalinkomster. Uppge därför inte skuldens räntor på blankett 7H. Lån för förvärvande av inkomst kan du uppge i MinSkatt. Förutsättningen för avdraget är att uthyrningen har ett stabilt syfte att förvärva inkomst, vilket är fallet när du tar ut gängse hyra.',
  },
  'empty-months': {
    question:
      'Bostaden stod tom i två månader mellan hyresgästerna. Får jag dra av skötselvederlagen för de månaderna?',
    answer:
      'Det får du, om bostaden hela tiden är i uthyrningsverksamhet. Utgifterna kan vara avdragbara också för tiden då bostaden tillfälligt står tom, till exempel när hyresgästen byts. Du måste kunna visa syftet med uthyrningen, till exempel med hyresannonser. Om bostaden står tom en lång tid anses uthyrningen inte nödvändigtvis längre vara verksamhet för att förvärva inkomst.',
  },
  'co-owned': {
    question:
      'Min make och jag äger bostaden till hälften, men jag betalade hela renoveringen. Vem drar av den?',
    answer:
      'Båda drar av renoveringens kostnader till hälften, även om bara den ena betalade dem. Utgifterna dras av i förhållande till ägarandelarna, på samma sätt som hyresinkomsten beskattas.',
  },
  trips: {
    question:
      'Jag körde med min egen bil till husbolagets bolagsstämma. Kan jag dra av resan?',
    answer:
      'Det kan du. Resor till bolagsstämman under uthyrningstiden är resor som hänför sig till uthyrningen. Grunden för avdraget är de faktiska kostnaderna för resorna. Resor som hänför sig till uthyrningen är också visnings-, besiktnings- och underhållsbesök.',
  },
}
