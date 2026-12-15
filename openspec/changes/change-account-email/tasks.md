## 1. The codes and the change in `Auth`

- [x] 1.1 `server/auth/auth.ts` and `platform/auth.server.ts`: `createEmailChangeCode`, `checkEmailChangeCode`, `createNewEmailCode`, `changeEmail` with `changeEmail: { enabled: true }` in the plugin's options, and `AuthSession.id` (design.md, decisions 3 and 4). The shared part of `checkDeletionCode` and `checkEmailChangeCode` goes in one helper
- [x] 1.2 `codeIdentifiers(email)` also gives the current address's change code, and `newEmailCodePrefix(userId)` is new. `anonymiseStatements` in `user.repository.server.ts` deletes the codes under the prefix as well
- [x] 1.3 Workers tests in `auth.server.test.ts`: the change itself, a code bound to its address and account, a taken address, an account created between the code and the change, expiry and 5 tries. Named after the spec where they match: "Other codes don't confirm the change", "The current code does nothing else", "A new code works only for its own address and account", "The new code doesn't sign in", "The address gets an account in the meantime"
- [x] 1.4 `deletion.server.test.ts`: "An unfinished email change goes with the account"
- [x] 1.5 Lint, typecheck, `pnpm knip`, `pnpm test src/server/platform/auth.server.test.ts src/features/account src/features/authentication`; commit `feat(auth): codes for changing the account's email address`

## 2. The change's logic and its emails

- [ ] 2.1 `src/lib/reasons.ts`: `email_unchanged` (field) and `email_in_use` (alert), with their messages in fi, then sv and en with the `translate` skill. The text of `email_in_use` says that the address has an account of its own and how to free it
- [ ] 2.2 `features/account/email-change-email.ts`: the code to the current address, the code to the new address and the notice to the old one, with `renderEmail()` and messages in fi, sv and en. Unit tests: "The email to the new address names nobody", the support address in the first and the last, and no code or action button in the notice
- [ ] 2.3 Repositories: `removeOthersStatement(userId, keptEndpoint?)` in `push-subscription.repository.server.ts`, and `afterEmailChangeStatements` in `user.repository.server.ts` (the other sessions and the codes), with Workers tests that other users' rows stay
- [ ] 2.4 `features/account/email-change.server.ts`: `requestCurrentCode`, `checkCurrentCode`, `requestNewCode` and `changeAccountEmail` with their dependencies passed in (design.md, decisions 1, 2, 5 and 7). Each failure says which code it is about. Export the address's limit key from `sign-in.server.ts`, and add the two rules to the check in `limits.server.test.ts`
- [ ] 2.5 Logs with ids only: `account.email_change_code_requested` and `account.email_change_refused` (with `code: 'current' | 'new'`), `account.email_changed`, `account.email_change_limit_reached` (`warn`), and at `error` `account.email_change_code_email_failed`, `account.email_change_notice_failed` and `account.email_change_cleanup_failed`. Tests assert the lines and that none holds an address
- [ ] 2.6 Workers tests in `email-change.server.test.ts` for the scenarios that aren't about the page: "No code to a new address without the current code", "An expired current code stops the change", "Asking for the code doesn't reveal the account", "Notifications continue only on this device", "A device without notifications keeps none of them", "Codes sent to the old address stop working", "The sign-out fails after the change", "A refused change sends no notice", "The notice can't be sent", "The sixth code to new addresses is refused", "Sign-in codes and change codes share the address's limit"
- [ ] 2.7 README: "Changing an address by hand", after "Granting Plus by hand" (design.md, decision 8). Try its statements against the local database
- [ ] 2.8 Lint, typecheck, `pnpm knip`, the touched Vitest files, `pnpm test src/messages.test.ts scripts/terms`; commit `feat(account): change the email address with codes to both addresses`

## 3. The page

- [ ] 3.1 `features/account/schemas.ts` and `functions.ts`: server functions for the four steps and for the number of pending invitations, with `emailSchema` and `codeSchema`. Each checks the session
- [ ] 3.2 `ChangeEmailPage.tsx` and `routes/_authed/account_.email.tsx`: the three steps, what happens to other devices, the support address for a lost mailbox, the pending invitations, requesting a new code, going back to correct the address, and the return to step one when the current code has expired. Messages in fi, sv and en. After the change, `/account` with the notice (`noticeState`) and the new address. Failures go through `clientLog` and `failureReason`
- [ ] 3.3 The link _Vaihda sähköpostiosoite_ in the account page's profile card, at least 44 px high, and `/account/email` in `TERMS_FREE_PATHS`
- [ ] 3.4 Component tests of the page: "A wrong current code stops the change", the two field reasons under the address, the step that follows each result, and the typed address kept when the current code expires
- [ ] 3.5 `e2e/support/account-email.ts` (opening the page, confirming with each address's code from the test inbox, the whole change), listed in `e2e/support/README.md`
- [ ] 3.6 `e2e/account-email.spec.ts`: a describe for each requirement of `account-email`, with the scenarios not covered in Vitest. Each requirement has at least one: for the limits "The fourth code to the current address is refused", for the devices "The other device is signed out" with a second browser context. An axe scan of each step
- [ ] 3.7 "Opening the email change from the account page" in `e2e/account.spec.ts`, and "The email address can be changed without accepting" in `e2e/privacy.spec.ts`
- [ ] 3.8 `docs/agents/current-state.md`: the change, its codes and what it cleans up
- [ ] 3.9 Lint, typecheck, `pnpm knip`, `pnpm test src/features/account src/router.test.ts src/messages.test.ts`, `pnpm test:e2e e2e/account-email.spec.ts e2e/account.spec.ts e2e/account-deletion.spec.ts e2e/privacy.spec.ts`, `pnpm check:traceability`; commit `feat(account): a page for changing the email address`

## 4. The privacy notice

- [ ] 4.1 `privacy.fi.ts` first, then `sv` and `en` with the `translate` skill: the codes and the notice among the emails and in Resend's entry, changing the address on the account page among the rights, and a device's push subscription ending when the address is changed on another device. Update `PRIVACY_DATE`; leave `TERMS_VERSION` unchanged
- [ ] 4.2 `docs/privacy/record-of-processing.md`: 1.1 (the address can be changed), 1.2 (the codes, and where a new address is stored until its code expires), 1.4 (the emails) and 1.8 (when a subscription ends)
- [ ] 4.3 `e2e/privacy.spec.ts`: "The privacy notice names the email address change". Lint, typecheck, `pnpm test src/features/privacy`, `pnpm test:e2e e2e/privacy.spec.ts`; commit `docs(privacy): changing the account's email address`

## 5. The user guide

- [ ] 5.1 With the `generate-user-guides` skill, `aloitus.mdx` in fi, sv and en: a section on changing the address after the one on changing the name, citing the requirements of `account-email`, with the lost mailbox, the address that already has an account, the other devices and the invitations. Update the hashes of "The account page" and "The deleted account is anonymised"
- [ ] 5.2 `tietosuoja.mdx` in fi, sv and en: the new emails, the page that stays open without accepting the terms, and the hashes. Also take out the mention of a setting for change notifications, which #246 removed
- [ ] 5.3 `docs/guide/capture/aloitus.capture.ts`: the page's first step and the new address step, with an account of its own so the demo accounts keep their addresses. `pnpm guide:check`, then `GUIDE_DEMO_TAG=$(date +%m%d%H%M) pnpm guide:capture docs/guide/capture/aloitus.capture.ts` and look at the shots in all three languages; commit `docs(guide): changing the email address`

## 6. Review and archive

- [ ] 6.1 Full `pnpm test`, `pnpm check:traceability` and `pnpm guide:check` locally, and CI green on the last push
- [ ] 6.2 The `pr-review` skill; fixes as `fix(...)` commits
- [ ] 6.3 `openspec archive change-account-email` as the last commit: `docs(openspec): archive change-account-email`
