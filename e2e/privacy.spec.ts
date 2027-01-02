import { expect, test, type Page } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import { buyPlus } from './support/payments'
import { setAcceptedTermsVersion } from './support/terms'
import { ENGLISH, FINNISH } from './support/language'

test.use(FINNISH)

test.describe('The privacy notice', () => {
  test('Reading the privacy notice without signing in', async ({
    page,
  }, testInfo) => {
    await page.goto('/privacy')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Tietosuojaseloste' }),
    ).toBeVisible()
    await expect(page.getByText('Oskari Kosonen').first()).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'tuki@kotivalo.app' }).first(),
    ).toBeVisible()
    await expect(page.getByText('Cloudflare, Inc.')).toBeVisible()
    await expect(page.getByText('Resend, Inc.')).toBeVisible()
    await expect(page).toHaveURL(/\/privacy$/)
    await checkAccessibility(page, testInfo, 'privacy notice')
  })

  test('The privacy notice in Swedish', async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: 'kotivalo_locale', value: 'sv', url: baseURL ?? '' },
    ])
    await page.goto('/privacy')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Dataskyddsbeskrivning' }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'support@kotivalo.app' }).first(),
    ).toBeVisible()
  })

  test('The privacy notice names the Plus status', async ({ page }) => {
    await page.goto('/privacy')

    await expect(page.getByText(/Onko sinulla Kotivalo Plus/)).toBeVisible()
    await expect(page.getByText(/aktiivinen asunto/)).toBeVisible()
  })

  test('The privacy notice names the reminders', async ({ page }) => {
    await page.goto('/privacy')

    await expect(
      page.getByText(/muistutukset sähköpostiin -valinta päällä/),
    ).toBeVisible()
    await expect(
      page.getByText(/Merkintä lähetetystä muistutuksesta säilyy 60 päivää/),
    ).toBeVisible()
    await expect(
      page.getByText(/muistutukset, joissa on asunnon osoite/),
    ).toBeVisible()
  })

  test('The privacy notice names the push notifications', async ({ page }) => {
    await page.goto('/privacy')

    await expect(
      page.getByText(/tallennamme selaimen ilmoituspalvelun antaman tilauksen/),
    ).toBeVisible()
    await expect(
      page.getByText(/Laitteen ilmoitustilaus säilyy, kunnes/),
    ).toBeVisible()
    await expect(
      page.getByText(/Ilmoitus on salattu niin, ettei palvelu voi lukea sitä/),
    ).toBeVisible()
    await expect(page.getByText(/lukitusnäytöllä/)).toBeVisible()
  })

  test('The privacy notice names what is new', async ({ page }) => {
    await page.goto('/privacy')

    await expect(
      page.getByText(/minkä sovelluksen uutuuksista olet viimeksi nähnyt/),
    ).toBeVisible()
  })

  test('The privacy notice names the receipt reading', async ({ page }) => {
    await page.goto('/privacy')

    await expect(page.getByText('Mistral AI SAS')).toBeVisible()
    await expect(
      page.getByText(
        /luetaanko kuittisi ja vastikelaskusi tekoälyllä \(oletuksena päällä\)/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(/käsittelee sen EU:ssa tai ETA:ssa sijaitsevissa/),
    ).toBeVisible()
    await expect(
      page.getByText(
        /eikä säilytä sitä lukemisen jälkeen eikä käytä sitä mallien kouluttamiseen/,
      ),
    ).toBeVisible()
  })

  test('The privacy notice names the tax questions', async ({ page }) => {
    await page.goto('/privacy')

    await expect(
      page.getByText(
        /Myös verokysymykseen vastaaminen Kotivalo Plussassa: palveluun lähtee kysymyksen teksti sellaisenaan/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(/Kotivalo ei tallenna kysymystä eikä vastausta/),
    ).toBeVisible()
  })

  test('The privacy notice names the charge invoice reading', async ({
    page,
  }) => {
    await page.goto('/privacy')

    await expect(
      page.getByText(
        /kuitin, laskun tai taloyhtiön paperin lukeminen Kotivalo Plussassa/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(
        /Kun Kotivalo Plus lukee taloyhtiön paperin .*, tallennamme lukemisen/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(
        /paperin tiivistelmä ja sen mainitsemat päivämäärät sekä korjauksesi niihin; tiivistelmä voi mainita henkilöitä/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(/Ne näkyvät niille, jotka saavat kirjata asunnon tietoja/),
    ).toBeVisible()
    await expect(
      page.getByText(
        /Paperin tiedosto lähtee lukemiseen heti, kun valitset sen dokumentin lomakkeella, myös jos et tallenna dokumenttia/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(
        /Taloyhtiön paperin lukeminen ja tiivistelmä säilyvät niin kauan kuin sen dokumentti/,
      ),
    ).toBeVisible()
  })

  test('The privacy notice names the change history', async ({ page }) => {
    await page.goto('/privacy')

    await expect(
      page.getByText(/Kun jonkun Kotivalo Plussan kattamaa asuntoa muutetaan/),
    ).toBeVisible()
    await expect(
      page.getByText(/Muutokset näkyvät kaikille, joilla on pääsy asuntoon/),
    ).toBeVisible()
    await expect(
      page.getByText(/Muutoshistoria säilyy 90 päivää/),
    ).toBeVisible()
  })

  test('The privacy notice names the rent account', async ({ page }) => {
    await page.goto('/privacy')

    await expect(
      page.getByText(
        /tallennamme vuokrasuhteelle tilin, jolle vuokra maksetaan \(IBAN\), tilinomistajan nimen ja vuokrasuhteen viitenumeron/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(
        /Ne näkyvät kaikille, joilla on pääsy asuntoon, ja tulostuvat vuokralaskuihin/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(/Vuokratili, tilinomistajan nimi ja viitenumero säilyvät/),
    ).toBeVisible()
  })

  test("The privacy notice names the building's contacts", async ({ page }) => {
    await page.goto('/privacy')

    await expect(
      page.getByText(
        /huoltoyhtiön, isännöitsijän ja muiden yhteystiedot .*Yhteystieto voi nimetä yhteyshenkilön puhelinnumeroineen ja sähköpostiosoitteineen/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(/Ne näkyvät kaikille, joilla on pääsy asuntoon\. Peruste/),
    ).toBeVisible()
    await expect(
      page.getByText(
        /Talon yhteystiedot ja muistiinpanot säilyvät, kunnes muutat tai poistat ne tai asunnon/,
      ),
    ).toBeVisible()
  })

  test('The privacy notice names the change notifications', async ({
    page,
  }) => {
    await page.goto('/privacy')

    await expect(
      page.getByText(
        /Ilmoitus muutoksesta lähetetään laitteisiin, joissa ilmoitukset ovat käytössä\. Lähetetyistä ilmoituksista muutoksista ei pidetä merkintää/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(
        /muut, joilla on pääsy asuntoon, saavat ilmoituksen muutoksesta: siinä näkyy nimesi.*lukitusnäytöllään/,
      ),
    ).toBeVisible()
  })

  test('The privacy notice names the email address change', async ({
    page,
  }) => {
    await page.goto('/privacy')

    await expect(
      page.getByText(
        /voit muuttaa nimeäsi ja sähköpostiosoitettasi tilisivulla/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(
        /sähköpostiosoitteen vaihdon koodit, ilmoituksen vanhaan osoitteeseen sähköpostiosoitteen vaihdosta \(siinä näkyy uusi osoite\)/,
      ),
    ).toBeVisible()
  })

  test('The privacy notice names the recording rights', async ({ page }) => {
    await page.goto('/privacy')

    await expect(
      page.getByText(/Onko sinulla jäsenenä kirjausoikeus/),
    ).toBeVisible()
    await expect(
      page.getByText(/Se näkyy kaikille, joilla on pääsy asuntoon\./),
    ).toBeVisible()
  })

  test('The privacy notice names the purchases and Stripe', async ({
    page,
  }) => {
    await page.goto('/privacy')

    await expect(
      page.getByText(/^Kotivalo Plussan ostaminen\. Kun ostat/),
    ).toBeVisible()
    await expect(
      page.getByText(
        /^Stripe Payments Europe, Limited \(Irlanti\).*sähköpostiosoitteesi.*uusi sähköpostiosoitteesi, jos vaihdat osoitetta.*Kortin tiedot annat Stripen sivulla/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(
        /^Resend, Inc\..*tilausvahvistus, jossa on hinta.*vahvistus oston peruuttamisesta, jossa on ilmoituksessa antamasi nimi/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(
        /tositteet säilytetään kuusi vuotta.*myös tilin poistamisen jälkeen/,
      ),
    ).toBeVisible()
  })
})

test.describe('The privacy notice names what the browser keeps on the device', () => {
  test('The notice names the device storage', async ({ page }) => {
    await page.goto('/privacy')

    const cookies = page.locator('p', { hasText: /^Evästeet\./ })
    await expect(cookies).toContainText('suljit asennuskortin')
    await expect(cookies).toContainText('valitsit viimeksi uuden kirjauksen')
    await expect(cookies).toContainText('joita ei lähetetä Kotivalolle')
    await expect(cookies).toContainText(
      'valinta lähetetään Kotivalolle kirjautuessasi',
    )
    await expect(cookies).toContainText('Analytiikkaa tai mainontaa ei ole.')
  })

  test("The notice names the demo's cookie", async ({ page }) => {
    await page.goto('/privacy')

    const cookies = page.locator('p', { hasText: /^Evästeet\./ })
    await expect(cookies).toContainText(
      'muistaa valitsemasi roolin evästeellä, kunnes suljet selaimen',
    )
    await expect(cookies).toContainText('demoon kirjoittamaasi tallenneta')
  })
})

test.describe('The terms of use', () => {
  test('Reading the terms without signing in', async ({ page }, testInfo) => {
    await page.goto('/terms')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Käyttöehdot' }),
    ).toBeVisible()
    await expect(
      page.getByText(/^Versio 7, voimassa \d+\.\d+\.\d+ alkaen$/),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', {
        name: 'Muiden henkilöiden tiedot (henkilötietojen käsittely)',
      }),
    ).toBeVisible()
    await expect(page).toHaveURL(/\/terms$/)
    await checkAccessibility(page, testInfo, 'terms of use')
    await page.emulateMedia({ colorScheme: 'dark' })
    await checkAccessibility(page, testInfo, 'terms of use, dark')
  })

  test('The terms in English', async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: 'kotivalo_locale', value: 'en', url: baseURL ?? '' },
    ])
    await page.goto('/terms')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Terms of use' }),
    ).toBeVisible()
  })

  test("The terms state the free tier's limits", async ({ page }) => {
    await page.goto('/terms')

    await expect(
      page.getByRole('heading', { name: 'Ilmaisversio ja Kotivalo Plus' }),
    ).toBeVisible()
    await expect(
      page.getByText(
        /yhteen asuntoon, ja kuitit ja dokumentit voivat viedä yhteensä 100 Mt/,
      ),
    ).toBeVisible()
    await expect(page.getByText(/Mitään ei poisteta\./)).toBeVisible()
  })

  test('The terms state that a receipt reading is a suggestion', async ({
    page,
  }) => {
    await page.goto('/terms')

    await expect(
      page.getByText(
        /kirjauksen summaa, päivää ja kategoriaa tai muutoksia asunnon vastikkeisiin/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(/tarkista tiedot ennen kuin tallennat tai hyväksyt ne/),
    ).toBeVisible()
  })

  test('The terms state that a tax answer is not advice', async ({ page }) => {
    await page.goto('/terms')

    await expect(
      page.getByText(
        /Kotivalo Plus voi vastata verokysymyksiin tekoälyllä Verohallinnon ohjeiden pohjalta/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(
        /Vastaus voi olla väärä tai puutteellinen, eikä se ole veroneuvontaa/,
      ),
    ).toBeVisible()
    await expect(
      page.getByText(/Tarkista vastaus Verohallinnon ohjeesta/),
    ).toBeVisible()
  })

  test("The terms state the members' recording rights", async ({ page }) => {
    await page.goto('/terms')

    await expect(
      page.getByText(
        /kirjaa asunnon tietoja, myös vuokralaisten tietoja, omistajien puolesta, ja rekisterinpitäjinä pysyvät omistajat/,
      ),
    ).toBeVisible()
  })

  test('Only the free version is provided as is', async ({ page }) => {
    await page.goto('/terms')

    await expect(
      page.getByText(/^Ilmaisversio tarjotaan sellaisenaan/),
    ).toBeVisible()
    await expect(
      page.getByText(/^Kotivalo Plussaa koskee lakisääteinen virhevastuu/),
    ).toBeVisible()
  })

  test('The processor terms name the providers', async ({ page }) => {
    await page.goto('/terms')

    await expect(
      page.getByText(/palveluntarjoajia \(Cloudflare, Resend ja Mistral AI\)/),
    ).toBeVisible()
  })
})

test.describe('The terms of sale', () => {
  /** A section of `/terms`, found by its heading. */
  const section = (page: Page, name: string) =>
    page
      .locator('section')
      .filter({ has: page.getByRole('heading', { level: 2, name }) })

  test('Reading the terms of sale', async ({ page }) => {
    await page.goto('/terms')

    const terms = section(page, 'Kotivalo Plussan myyntiehdot')
    await expect(terms).toContainText(
      'Oskari Kosonen, Y-tunnus 3675431-4, Esimerkkikatu 1, 00100 Helsinki, +358 40 000 0000',
    )
    await expect(terms).toContainText(
      'palvelin-, tekoäly-, sähköposti- tai maksupalvelun hinnat taikka arvonlisävero',
    )
    await expect(terms).toContainText(
      'Myyjällä on lakisääteinen vastuu digitaalisen palvelun virheistä.',
    )
  })

  test('The withdrawal form can be read before buying', async ({ page }) => {
    await page.goto('/terms#peruuttaminen')

    const withdrawal = section(page, 'Kotivalo Plussan oston peruuttaminen')
    await expect(
      withdrawal.getByText('Peruuttamisoikeus', { exact: true }),
    ).toBeInViewport()
    await expect(withdrawal).toContainText('kohdassa Peruuta osto')
    await expect(
      withdrawal.getByRole('heading', { name: 'Peruuttamislomake' }),
    ).toBeVisible()
    await expect(withdrawal).toContainText(
      'Vastaanottaja: Oskari Kosonen, Esimerkkikatu 1, 00100 Helsinki, tuki@kotivalo.app',
    )
    await expect(
      withdrawal.getByText('Tilauspäivä (*)/Vastaanottopäivä (*):', {
        exact: true,
      }),
    ).toBeVisible()
  })

  test('The terms limit a price rise', async ({ page }) => {
    await page.goto('/terms#myyntiehdot')

    const terms = section(page, 'Kotivalo Plussan myyntiehdot')
    await expect(
      terms.getByRole('heading', { name: 'Kotivalo Plussan myyntiehdot' }),
    ).toBeInViewport()
    await expect(terms).toContainText(/enintään 10\s% vuodessa/)
    await expect(terms).toContainText(
      'sähköpostilla vähintään kuukautta ennen kuin se tulee voimaan',
    )
    await expect(terms).toContainText('voit päättää tilauksen ennen sitä')
  })

  test('The terms of sale in Swedish', async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: 'kotivalo_locale', value: 'sv', url: baseURL ?? '' },
    ])
    await page.goto('/terms#myyntiehdot')

    const terms = section(page, 'Försäljningsvillkor för Kotivalo Plus')
    await expect(
      terms.getByRole('heading', {
        name: 'Försäljningsvillkor för Kotivalo Plus',
      }),
    ).toBeInViewport()
    await expect(terms).toContainText('lagstadgat ansvar för fel')
  })
})

test.describe('Links to the privacy notice and the terms', () => {
  test('Opening the privacy notice from the sign-in page', async ({ page }) => {
    await page.goto('/sign-in')
    await page.getByRole('link', { name: 'Tietosuojaseloste' }).click()

    await expect(page).toHaveURL(/\/privacy\?from=%2Fsign-in$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Tietosuojaseloste' }),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Takaisin' }).click()
    await expect(page).toHaveURL(/\/sign-in$/)
  })

  test('Opening the terms from the account page', async ({ page }) => {
    await signIn(page, uniqueEmail('ehdot'), 'Ehdot')
    await page.goto('/account')
    await page.getByRole('link', { name: 'Käyttöehdot' }).click()

    await expect(page).toHaveURL(/\/terms\?from=%2Faccount$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Käyttöehdot' }),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Takaisin' }).click()
    await expect(page).toHaveURL(/\/account$/)
  })
})

test.describe('Accepting a new version of the terms', () => {
  test('An existing user accepts the terms', async ({ page, request }) => {
    const email = uniqueEmail('hyvaksyja')
    await signIn(page, email, 'Annika')
    // An account from before the terms existed.
    await setAcceptedTermsVersion(request, email)

    await page.goto('/properties/new')

    await expect(page).toHaveURL(
      /\/accept-terms\?redirect=%2Fproperties%2Fnew$/,
    )
    await expect(
      page.getByRole('heading', { name: 'Hyväksy käyttöehdot' }),
    ).toBeVisible()
    // Reading the terms first keeps where she was going.
    await page.getByRole('link', { name: 'Käyttöehdot' }).click()
    await expect(page).toHaveURL(
      /\/terms\?from=%2Faccept-terms%3Fredirect%3D%252Fproperties%252Fnew$/,
    )
    await page.getByRole('link', { name: 'Takaisin' }).click()
    await expect(page).toHaveURL(
      /\/accept-terms\?redirect=%2Fproperties%2Fnew$/,
    )
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Hyväksy käyttöehdot' }).click()
    await expect(page).toHaveURL('/properties/new')
    await expect(
      page.getByRole('heading', { name: 'Uusi asunto' }),
    ).toBeVisible()
  })

  test("Changing the name doesn't accept the terms", async ({
    page,
    request,
  }) => {
    const email = uniqueEmail('nimenvaihto')
    await signIn(page, email, 'Annika')
    await setAcceptedTermsVersion(request, email)
    await page.goto('/account')

    await page.getByRole('button', { name: 'Muuta nimeä' }).click()
    const dialog = page.getByRole('dialog', { name: 'Muuta nimeä' })
    await dialog.getByRole('textbox', { name: 'Nimi' }).fill('Anni')
    await dialog.getByRole('button', { name: 'Tallenna' }).click()
    await expect(dialog).toBeHidden()
    await page.goto('/')

    await expect(page).toHaveURL(/\/accept-terms/)
  })

  test('A new version asks again', async ({ page, request }) => {
    const email = uniqueEmail('uusiversio')
    await signIn(page, email, 'Annika')
    await page.goto('/')
    await expect(page).toHaveURL('/')
    // The account accepted an older version than the current one.
    await setAcceptedTermsVersion(request, email, 0)

    await page.goto('/')

    await expect(page).toHaveURL(/\/accept-terms/)
  })

  test('The account page stays open without accepting', async ({
    page,
    request,
  }) => {
    const email = uniqueEmail('tili')
    await signIn(page, email, 'Annika')
    await setAcceptedTermsVersion(request, email)

    await page.goto('/account')

    await expect(page).toHaveURL(/\/account$/)
    await expect(
      page.getByRole('button', { name: 'Lataa tiedot' }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Poista tili' }),
    ).toBeVisible()
  })

  test('The email address can be changed without accepting', async ({
    page,
    request,
  }) => {
    const email = uniqueEmail('osoite')
    await signIn(page, email, 'Annika')
    await setAcceptedTermsVersion(request, email)

    await page.goto('/account/email')

    await expect(page).toHaveURL(/\/account\/email$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Vaihda sähköpostiosoite' }),
    ).toBeVisible()
  })

  test('The acceptance page tells a buyer how to get the refund', async ({
    page,
    request,
  }) => {
    const email = uniqueEmail('hyvitys')
    await signIn(page, email, 'Annika')
    await setAcceptedTermsVersion(request, email)

    await page.goto('/')

    await expect(page).toHaveURL(/\/accept-terms/)
    await expect(
      page.getByText(
        /kirjoita osoitteeseen tuki@kotivalo\.app, ennen kuin poistat tilisi: .*käyttämättömän ajan hinnan/,
      ),
    ).toBeVisible()
  })

  test.describe('in English', () => {
    // The payment helpers are in English.
    test.use(ENGLISH)

    test('Withdrawing without accepting the new terms', async ({
      page,
      request,
    }) => {
      const email = uniqueEmail('peruutus')
      await signIn(page, email, 'Annika')
      await buyPlus(page)
      await setAcceptedTermsVersion(request, email)
      await page.goto('/account')
      await waitForHydration(page)

      await page
        .getByRole('link', { name: 'Withdraw from the purchase' })
        .click()
      await expect(page).toHaveURL(/\/plus\/withdraw$/)
      await page.getByRole('button', { name: 'Confirm withdrawal' }).click()

      await expect(
        page.getByRole('heading', {
          name: 'You have withdrawn from the purchase',
        }),
      ).toBeVisible()
    })
  })

  test('A user who has accepted is not asked again', async ({ page }) => {
    await signIn(page, uniqueEmail('hyvaksynyt'), 'Annika')

    await page.goto('/accept-terms')

    await expect(page).toHaveURL('/')
  })
})
