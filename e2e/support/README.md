# e2e helpers

Shared Playwright helpers for `e2e/*.spec.ts` and the guide's capture scripts (`docs/guide/capture/`). Read this before writing a Playwright test, and add a new helper here.

- `flats.ts` (`addFlat`, `flatId`)
- `transactions.ts` (`logEntry` through the form, `jpegPhoto` and `pdfReceipt` receipt files)
- `tenancies.ts` (`addTenant` through the form, 890 € when no rent is suggested, with `occupants` and `keepFees`, `aino` as a tenant, `addTenancyGap(page, flatId, year)` two tenancies with April and May vacant, `changeRent` on the rent card, `setOneOffRent` through the one-off form, `setOccupants` on the occupants card, `addFee` and `openFee` on the fees card, `TENANCY_PAGE` the address of the Tenancy page or of another tenancy's own page, which the forms return to)
- `account-deletion.ts` (`openDeleteAccount`, `requestDeletionCode`, `deleteAccount(page, email)` through the page, the code read from the test inbox)
- `account-email.ts` (`openChangeEmail`, `confirmWithCurrentAddress(page, email)` step 1 with the code read from the test inbox, `giveNewAddress`, `enterNewAddressCode`, `changeEmail(page, email, newEmail)` the whole change through the page)
- `data-export.ts` (`downloadExport` selects _Lataa tiedot_ and gives the ZIP's file name and entries unzipped with fflate, `useFinnish`, `todayInFinland`)
- `documents.ts` (`addDocument` through the form, `pdfFile`, `openDocuments`)
- `usage-charges.ts` (`addUsageCharge`, `openUsageCharges`, `openUsageCharge`, `setOneOffUsageCharge` through the one-off form opened with "Add a one-off month")
- `amounts.ts` (`openAmounts`, `setAmount`, `setTreatment` on the charge amounts page, `setOneOffCharge` through the one-off form)
- `rent-payments.ts` (`currentTenancyId`, `openRentMonth`, `recordPayment` through the dialog)
- `deposits.ts` (`addEndedTenancy` with a 1 780 € deposit, `endedTenancyId` from the row's link to its own page, `openDepositReturn`, `recordDepositReturn` through the form)
- `terms.ts` (`setAcceptedTermsVersion(request, email, version?)` through the test hook `POST /api/test/terms-version`, open only while capturing like the test inbox, to play an account that hasn't accepted the current terms)
- `plus.ts` (`setPlus(request, email, plus = true)` through the test hook `POST /api/test/plus`, open only while capturing: gives an account Kotivalo Plus or takes it away, after the account exists)
- `reminders.ts` (`runReminders(request, email, today, channel = 'email')` through the test hook `POST /api/test/reminders`, `reminderEmails` the reminder emails in the test inbox, `linkPaths` the paths of an email's links)
- `push.ts` (`stubPush(page, { supported, permission, answer })` before the page loads: replaces the browser's notification permission and `PushManager` with a subscription on `fcm.googleapis.com` kept in `localStorage`, one browser context being one device; `pushNotifications(request, email)` the payloads sent to that account's devices, reminders and change notifications, through `GET /api/test/push`; `turnOnPush(page)` turns the account page's device switch on)
- `sharing.ts` (`ownerWithFlat`, `openSharing`, `invite`, `pending`, `invited`, `invitationCard`, `accepted`, `coOwned`: inviting and accepting a co-owner)
- `statistics.ts` (`monthAgo(n)` a month relative to today with its name and typed dates, `openStatistics(page, query)`, `recordRecentRent(page, id, { start, months, rent })` a tenant and the rent payments of the last full months, `flatWithRent(page, { months, rent })` a flat with a tenant and the rent payments of the last full months through the forms, `netResult`, `incomeAndCosts` and `rentAndCharges` the sections, `category(page, name)` a category under the income and costs chart with its sum, `showYears`, `flatButton` and `chooseFlat`, `openTable`; the person selector is `holderButton` and `chooseHolder` of `year-summary.ts`)
- `ledger.ts` (`openLedger(page, flatId, year?)`, `ledgerMonth(page, month)` a month's card by its English name, `ledgerYear(page, year)` the card of the year's totals: the income and costs page)
- `year-summary.ts` (`openYearSummary`, `summaryCard`, `openFlatYear`, `holderButton`, `chooseHolder`)
- `rent-invoices.ts` (`openTenancy`, `rentInvoiceCard`, `openRentAccount` and `saveRentAccount` the account dialog, `setRentAccount(page, account?)` the whole dialog with `ACCOUNT`: Annika Laine's `FI21 1234 5600 0007 85`, `openDownload`, `periodValues(dialog)` the months offered and the period chosen, `choosePeriod(dialog, from, to)`, `downloadedBytes`)
- `changes.ts` (`openDetails`, `openChangeHistory`, `latestChanges`, `changeHistoryCard`: the flat's change history)
- `install.ts` (`USER_AGENTS` to play an iPhone, an in-app browser, Android or a computer with `test.use({ userAgent })`; before the page loads: `stubInstallPrompt(page, outcome)` fires `beforeinstallprompt` with a stubbed `prompt()`, and `appinstalled` on `accepted`, counted by `promptCalls`; `runInstalled(page)` makes the display mode `standalone`; `dismissInstallCard(page, day)` stores the card's dismissal in `localStorage`)
- `axe.ts` (`checkAccessibility(page, testInfo, label)`: an axe scan of the page, serious and critical findings fail the test softly and the others are attached)
- `sign-in.ts`: `signIn(page, email, name?)` signs in and gives a name to a new account; `waitForHydration(page)` before submitting a form on a freshly loaded page, or the browser submits it without the app
