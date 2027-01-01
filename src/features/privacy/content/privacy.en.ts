import { em, link, p, strong, support, ul, type LegalDocument } from './types'

const OMBUDSMAN = link('tietosuoja.fi', 'https://tietosuoja.fi')
const DPF = link(
  'dataprivacyframework.gov',
  'https://www.dataprivacyframework.gov/list',
)

export const privacyEn: LegalDocument = {
  title: 'Privacy notice',
  intro: [
    'This notice explains how Kotivalo processes your personal data. The original language is Finnish; the Swedish and English versions are translations.',
  ],
  sections: [
    {
      heading: 'Controller',
      blocks: [
        p(
          'Kotivalo is run by Oskari Kosonen (business ID 3675431-4). Questions and requests about data protection: ',
          support,
          '.',
        ),
      ],
    },
    {
      heading: 'What data we process and why',
      blocks: [
        p(
          strong('User account.'),
          ' Your email address, the name you give yourself, your language and appearance, and when the account was created. You sign in with the email address, and your name is shown to the people you share a flat with. We also store which of the app’s news you have seen last, so that Kotivalo knows whether there is something new for you. Basis: providing the service to you under the terms of use (contract).',
        ),
        p(
          strong('Signing in.'),
          ' One-time codes for signing in, deleting the account and changing the email address, and sessions. When you change your email address, the code sent to the new address is stored with that address until it expires. A session stores a browser identifier, not an IP address. The IP address is used to limit code requests and the browser’s error reports. Basis: contract, and the legitimate interest of protecting the service from abuse.',
        ),
        p(
          strong('Flat data.'),
          ' The flats, ownership shares, charges, entries and receipts, tenancies, rent payments, deposits and documents that you record yourself. Basis: contract. The personal data you record about other people, such as tenants, is covered under ',
          em('Tenants’ data'),
          '.',
        ),
        p(
          strong('The building’s contacts and notes.'),
          ' For each flat, the contacts of the maintenance company, the property manager and others (name, phone numbers, email address, website and the address of a fault report form) and short notes on sauna slots, laundry, waste and parking. A contact may name a contact person with a phone number and an email address. They are seen by everyone with access to the flat. Basis: contract.',
        ),
        p(
          strong('Kotivalo Plus.'),
          ' Whether you have Kotivalo Plus and when it was granted, when a Plus for a limited time ends, and which of your flats is your active flat in the free version. They decide which flats you can record data for and how much storage you have. Also whether your receipts and charge invoices are read with AI (on by default); you can change the choice on the form for a new expense and a new document. Basis: contract.',
        ),
        p(
          strong('Buying Kotivalo Plus.'),
          ' When you buy Kotivalo Plus, we store the ids of the subscription at the payment service, its status, price and billing interval, the dates of the period and of its end, and the times of a withdrawal and its refund, if any. You give the card details straight to the payment service, and Kotivalo doesn’t see them. Basis: contract. For the bookkeeping we keep the vouchers of purchases and refunds. Basis: legal obligation.',
        ),
        p(
          strong('Housing company paper readings.'),
          ' When Kotivalo Plus reads a housing company paper (a charge invoice or notice, a notice, a general meeting invitation, minutes or a financial statement), we store the reading with the document: the paper’s company and unit, its category, its periods, the names and amounts of its lines, the financing charge’s treatment and the sentence it was read from, and the corrections you make. The reading includes the paper’s summary and the dates it names, with your corrections to them; the summary may name people even though the AI is asked to leave names out. We also store the names you have matched to the flat’s charges, so the next invoice is recognised. They are seen by those who may record the flat’s data. The paper’s file is sent for reading as soon as you choose it on the document form, even if you don’t save the document. When the reading is done, your browser keeps it sealed for at most 24 hours, and it is stored only when you save the document; a sealed reading is not kept on the server. Basis: contract (a feature of Kotivalo Plus).',
        ),
        p(
          strong('Recording rights.'),
          ' Whether you, as a member, have recording rights on a flat shared with you and when they were given. They decide whether you can record the flat’s data. They are visible to everyone with access to the flat. Basis: contract.',
        ),
        p(
          strong('Reminders.'),
          ' Whether the reminders by email choice is on (it is by default), and a record of the reminders already sent: to whom, about which flat, which kind of reminder and what it was about, and when it was sent. The record makes sure the same reminder is not sent twice. Basis: contract.',
        ),
        p(
          strong('Reminders as notifications.'),
          ' When you turn notifications on on a device, we store the subscription your browser’s push service gives: the address a notification is delivered to, its encryption keys and when it was turned on. The reminder notifications sent are recorded in the same way as the email reminders. Basis: contract.',
        ),
        p(
          strong('Change notifications.'),
          ' The notification of a change goes to the devices that have notifications on. The change notifications sent are not recorded. Basis: contract.',
        ),
        p(
          strong('Change history.'),
          ' When a flat that Kotivalo Plus covers is changed, we store who made the change, what kind of change it was, which record it concerned (as an id) and when. Amounts, names and other text are not stored: they are read from the flat’s current data when the change is shown. The changes are seen by everyone with access to the flat, under the name of the person who made them or as You. Basis: contract (a feature of Kotivalo Plus).',
        ),
        p(
          strong('Rent account and reference number.'),
          ' For the rent invoice of Kotivalo Plus we store for a tenancy the account the rent is paid to (IBAN), the account holder’s name and the tenancy’s reference number. They are seen by everyone with access to the flat and are printed on the rent invoices you give the tenant. The invoice is drawn in your browser and is not stored. Basis: contract (a feature of Kotivalo Plus).',
        ),
        p(
          strong('Emails.'),
          ' Kotivalo sends sign-in codes, codes that confirm deleting an account, codes for changing the email address, a notice to the old address that the email address was changed (which shows the new address), invitations to share a flat, the reminders of Kotivalo Plus, and confirmations of your Kotivalo Plus subscription and of withdrawing from the purchase. An invitation shows the sender’s name and email address. We get the recipient’s email address from the sender. A reminder shows the flat’s address, the tenant’s name, amounts and dates: late rent, a tenancy about to end, a deposit not returned or the start of the tax season. The confirmation of the subscription shows the price, the billing interval and the subscription’s dates, and the confirmation of a withdrawal shows the name you gave on the notice, the time of the notice, the purchase date and the price. Basis: contract; for the recipient of an invitation, the sender’s legitimate interest in sharing the flat.',
        ),
        p(
          strong('Logs.'),
          ' The service logs events to investigate faults. The logs hold the user’s identifier (a random id), not names, email addresses or amounts. Basis: the legitimate interest of keeping the service working and secure.',
        ),
        p(
          strong('Cookies.'),
          ' Kotivalo uses only cookies that are strictly necessary: for signing in, language and appearance. The browser also keeps two things on your device that are not sent to Kotivalo: the day you closed the install card, and the flat you last chose in the new entry form. If you choose a language before signing in, the browser remembers the choice until you sign in or close the tab, and the choice is sent to Kotivalo when you sign in. The open demo (demo.kotivalo.app) remembers the chosen role in a cookie until you close the browser, and what you type in the demo is not saved. There is no analytics or advertising.',
        ),
        p(
          strong('Required data.'),
          ' The email address and the name are needed to use the service: without them you can’t sign in or use Kotivalo. Everything else you record by choice.',
        ),
        p(
          strong('Automated decisions.'),
          ' Kotivalo makes no automated decisions about you and does no profiling. The tax figures and the tax estimate are calculations for you to use as an aid.',
        ),
      ],
    },
    {
      heading: 'How long data is kept',
      blocks: [
        ul(
          [
            'The user account and the flat data are kept until you delete them or your account. When you delete your account, your name and email address are deleted. In flats that stay with other owners, the entries you made remain and are shown under the name ',
            em('Deleted user'),
            '.',
          ],
          [
            'A session ends after 30 days of inactivity or when you sign out. The codes are valid for 10 minutes. Expired sessions and codes are deleted within a day.',
          ],
          [
            'IP addresses used for limiting are deleted after two days at the latest.',
          ],
          ['Expired invitations are deleted within a day.'],
          ['Logs are kept for 7 days.'],
          [
            'The record of a reminder sent is kept for 60 days from when it was sent.',
          ],
          [
            'A device’s push subscription is kept until you turn notifications off on the device, sign out on the device, change the account’s email address on another device, the push service reports the subscription gone or you delete your account.',
          ],
          [
            'A tenancy’s rent account, the holder’s name and the reference number are kept as long as the tenancy is, as the flats’ other data.',
          ],
          [
            'The change history is kept for 90 days. Changes made by a deleted account stay in the flats’ history as Deleted user for that time.',
          ],
          [
            'The building’s contacts and notes are kept until you change or remove them, or the flat.',
          ],
          [
            'A housing company paper’s reading and summary are kept as long as its document, and the line names you have matched to a charge as long as the charge.',
          ],
          [
            'The data of a subscription is kept in Kotivalo until you delete your account. The vouchers of purchases and refunds are kept for six years from the end of the year in which the accounting period ended, because the Accounting Act requires it. They stay at the payment service and in Kotivalo’s bookkeeping also after the account is deleted.',
          ],
          [
            'Backups are kept for 30 days. Data deleted in the app therefore disappears completely after 30 days at the latest.',
          ],
          ['Resend keeps the emails it sends for 30 days.'],
        ),
      ],
    },
    {
      heading: 'Who processes the data',
      blocks: [
        p('These service providers process data on Kotivalo’s behalf:'),
        ul(
          [
            strong('Cloudflare, Inc.'),
            ': the app’s servers, database, files, backups and logs. The database, files and backups are in the EU.',
          ],
          [
            strong('Resend, Inc.'),
            ': sending email: sign-in, deletion and email change codes, a notice to the old address that the email address was changed (which shows the new address), invitations, reminders with the flat’s address, the tenant’s name, amounts and dates, the confirmation of a Kotivalo Plus subscription with the price, the billing interval and dates, and the confirmation of withdrawing from the purchase with the name you gave on the notice, the time of the notice, the purchase date and the price. The recipient’s address and the content of the message are stored in the United States.',
          ],
          [
            strong('Mistral AI SAS'),
            ': reading a receipt, an invoice or a housing company paper in Kotivalo Plus. The file’s image or PDF is sent to the service, and it may show names, addresses and the last digits of a payment card. The service processes it in data centres in the EU or the EEA, does not keep it after the reading and does not use it to train models. Also for answering a tax question in Kotivalo Plus: the text of the question is sent as it is, on the same terms. Kotivalo stores neither the question nor the answer.',
          ],
          [
            strong('Stripe Payments Europe, Limited'),
            ' (Ireland): the payments, subscriptions, receipts and refunds of Kotivalo Plus. Your email address, language and random user id are sent to the service when you go to pay, and your new email address if you change your address later. You give the card details on Stripe’s page. Stripe processes the data for Kotivalo, and as a controller of its own when it prevents fraud, meets its legal obligations and passes the payment on to the banks. Data is also transferred to the United States.',
          ],
        ),
        p(
          'Data is transferred to the United States under the EU–US Data Privacy Framework; Cloudflare, Resend and Stripe are certified under it. The European Commission’s standard contractual clauses are the fallback. Some of Mistral AI’s own subprocessors, such as security services, may be outside the EEA; those transfers are then based on a European Commission adequacy decision or on the standard contractual clauses.',
        ),
        p(
          'You can check the companies’ certification in the framework’s list (',
          DPF,
          '). For a copy of the standard contractual clauses, write to ',
          support,
          '.',
        ),
        p(
          strong('Your browser’s push service.'),
          ' If you turn notifications on on a device, a notification goes through the push service of your browser’s maker (Google, Apple, Mozilla or Microsoft). It is encrypted so that the service can’t read it. On the device, also on its lock screen, a reminder shows the kind of reminder and the flat’s address, no names or amounts. When you change a flat’s details, the others with access to the flat get a change notification: it shows your name, the kind of change and the flat’s address, also on their lock screens, but no amounts and not the tenant’s name.',
        ),
        p(
          'A flat’s data is visible to everyone you have shared the flat with. Data is not sold or given to others.',
        ),
      ],
    },
    {
      heading: 'Your rights',
      blocks: [
        ul(
          [
            strong('Access:'),
            ' you can download the data you have recorded under ',
            em('Download your data'),
            ' on the account page. For a copy of your other data, such as sessions, write to ',
            support,
            '.',
          ],
          [
            strong('Portability:'),
            ' ',
            em('Download your data'),
            ' gives your data as spreadsheets and files you can use in other services.',
          ],
          [
            strong('Rectification:'),
            ' you can change your name and email address on the account page and the data you have recorded in the app.',
          ],
          [
            strong('Erasure:'),
            ' you can delete your account under ',
            em('Delete account'),
            ' on the account page.',
          ],
          [strong('Restriction of processing:'), ' write to ', support, '.'],
          [
            strong('Complaint:'),
            ' you can complain to the Data Protection Ombudsman (',
            OMBUDSMAN,
            ') if you think your data is processed unlawfully.',
          ],
        ),
        p('We reply to requests within a month.'),
      ],
    },
    {
      heading: 'Right to object',
      blocks: [
        p(
          'You can object at any time to processing based on legitimate interest: limiting code requests and error reports, logs and invitations. Write to ',
          support,
          '. We stop the processing unless there are compelling grounds to continue, such as protecting the service from abuse.',
        ),
      ],
    },
    {
      heading: 'Risks of the processing',
      blocks: [
        ul(
          [
            'Anyone who can get into your email can sign in to your account. Protect your email with a strong password and two-step verification.',
          ],
          [
            'Everyone you share a flat with sees its data and documents, including members whose ownership share is 0 %. Share a flat only with the people who should see them.',
          ],
          [
            'Leases often contain personal identity codes. If someone gets into your account without permission, they may be exposed.',
          ],
          [
            'Kotivalo is run by one person. Connections are encrypted, files are private and the data is backed up daily, but a fault or a personal data breach can’t be ruled out entirely. We tell you without undue delay of a personal data breach that threatens your rights.',
          ],
        ),
      ],
    },
    {
      heading: 'Tenants’ data',
      blocks: [
        p(
          'When you record a tenant’s name, contact details or lease in Kotivalo, you are the controller of that data and Kotivalo processes it on your behalf under the ',
          link('terms of use', '/terms'),
          '. A tenant can ask you for their data. You can correct and delete a tenant’s data in the app.',
        ),
      ],
    },
    {
      heading: 'Changes',
      blocks: [
        p(
          'We announce changes to this notice on this page with the date of the update. Significant changes, such as a new service provider or a new purpose, we also announce by email before they take effect.',
        ),
      ],
    },
  ],
}
