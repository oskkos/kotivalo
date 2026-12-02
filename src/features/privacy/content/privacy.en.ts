import { em, link, p, strong, support, ul, type LegalDocument } from './types'

const OMBUDSMAN = link('tietosuoja.fi', 'https://tietosuoja.fi')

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
          'Kotivalo is run by Oskari Kosonen as a private person. Questions and requests about data protection: ',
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
          ' Your email address, the name you give yourself, your language and appearance, and when the account was created. You sign in with the email address, and your name is shown to the people you share a flat with. Basis: providing the service to you under the terms of use (contract).',
        ),
        p(
          strong('Signing in.'),
          ' One-time sign-in and deletion codes, and sessions. A session stores a browser identifier, not an IP address. The IP address is used to limit code requests and the browser’s error reports. Basis: contract, and the legitimate interest of protecting the service from abuse.',
        ),
        p(
          strong('Flat data.'),
          ' The flats, ownership shares, charges, entries and receipts, tenancies, rent payments, deposits and documents that you record yourself. Basis: contract. The personal data you record about other people, such as tenants, is covered under ',
          em('Tenants’ data'),
          '.',
        ),
        p(
          strong('Emails.'),
          ' Kotivalo sends sign-in codes, codes that confirm deleting an account, and invitations to share a flat. An invitation shows the sender’s name and email address. Basis: contract; for the recipient of an invitation, the sender’s legitimate interest in sharing the flat.',
        ),
        p(
          strong('Logs.'),
          ' The service logs events to investigate faults. The logs hold the user’s identifier (a random id), not names, email addresses or amounts. Basis: the legitimate interest of keeping the service working and secure.',
        ),
        p(
          strong('Cookies.'),
          ' Kotivalo uses only cookies that are strictly necessary: for signing in, language and appearance. There is no analytics or advertising.',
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
            'A session ends after 30 days of inactivity or when you sign out. A sign-in code is valid for 10 minutes. Expired sessions and codes are deleted within a day.',
          ],
          [
            'IP addresses used for limiting are deleted after two days at the latest.',
          ],
          ['Expired invitations are deleted within a day.'],
          ['Logs are kept for 7 days.'],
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
            ': sending email. The recipient’s address and the content of the message are stored in the United States.',
          ],
        ),
        p(
          'Data is transferred to the United States under the EU–US Data Privacy Framework; both companies are certified under it. The European Commission’s standard contractual clauses are the fallback.',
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
            ' you can download all your data under ',
            em('Download your data'),
            ' on the account page.',
          ],
          [
            strong('Erasure:'),
            ' you can delete your account under ',
            em('Delete account'),
            ' on the account page.',
          ],
          [
            strong('Rectification:'),
            ' you can change your name and the data you have recorded in the app.',
          ],
          [
            strong('Other requests'),
            ' (for example restriction of or objection to processing): write to ',
            support,
            '. We reply within a month.',
          ],
          [
            strong('Complaint:'),
            ' you can complain to the Data Protection Ombudsman (',
            OMBUDSMAN,
            ') if you think your data is processed unlawfully.',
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
          'We announce changes to this notice on this page with the date of the update.',
        ),
      ],
    },
  ],
}
