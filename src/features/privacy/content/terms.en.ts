import { link, p, strong, support, ul, type LegalDocument } from './types'

export const termsEn: LegalDocument = {
  title: 'Terms of use',
  intro: [
    'The original language of these terms is Finnish; the Swedish and English versions are translations.',
  ],
  sections: [
    {
      heading: 'The service',
      blocks: [
        p(
          'Kotivalo is an aid for landlords to keep track of flats, tenancies, income and expenses. The service is run by Oskari Kosonen (business ID 3675431-4, ',
          support,
          '). The service has a free version and the fuller Kotivalo Plus.',
        ),
      ],
    },
    {
      heading: 'The free version and Kotivalo Plus',
      blocks: [
        p(
          "In the free version you can record data for one flat, and receipts and documents can take up to 100 MB in total. Archived flats and flats that someone's Kotivalo Plus covers don't count. Kotivalo Plus has no limit on flats and 5 GB of storage. Kotivalo Plus covers every flat its holder owns a share of, for the other owners too.",
        ),
        p(
          "If you go over the free version's limits, for example when Kotivalo Plus ends, the other flats become read-only: their data, the form 7H figures and the data download keep working, but nothing new can be recorded on them. New files can't be stored until there is room. Nothing is deleted.",
        ),
      ],
    },
    {
      heading: 'User account',
      blocks: [
        p(
          'You sign in with a code sent to your email. Make sure nobody else can access your email. Your name is shown to the people you share a flat with.',
        ),
        p(
          'The administrator may close an account that is used to abuse the service, for example to send spam through invitations or to overload the service.',
        ),
      ],
    },
    {
      heading: 'Tax figures',
      blocks: [
        p(
          'The figures Kotivalo calculates, such as the figures for form 7H and the tax estimate, are an aid. They are based on the data you have recorded and on Kotivalo’s reading of the tax rules. You are responsible for your own tax return: check the figures before you file them.',
        ),
      ],
    },
    {
      heading: 'Receipt and charge invoice reading',
      blocks: [
        p(
          'Kotivalo Plus can read receipts, invoices and housing company documents with AI and suggest values, such as an entry’s amount, date and category or changes to a flat’s charges. The suggestion is an aid: check the details before you save or accept them.',
        ),
      ],
    },
    {
      heading: 'Tax questions',
      blocks: [
        p(
          'Kotivalo Plus can answer tax questions with AI from the Tax Administration’s guidance. An answer can be wrong or incomplete, and it isn’t tax advice. Check the answer in the Tax Administration’s guidance before you rely on it.',
        ),
      ],
    },
    {
      heading: 'Liability',
      blocks: [
        p(
          'The service is provided as is, without any warranty that it works, is available or is free of errors. The administrator is not liable for damage caused by using the service or by its being unavailable, unless mandatory law requires otherwise. Download your data from the account page regularly if you want a copy of your own.',
        ),
      ],
    },
    {
      heading: 'If the service ends',
      blocks: [
        p(
          'If the service is shut down, this is announced by email at least 30 days ahead, so that you have time to download your data. You can stop using the service at any time by deleting your account.',
        ),
      ],
    },
    {
      heading: 'Data about other people (processing of personal data)',
      blocks: [
        p(
          'This section is an agreement on the processing of personal data under Article 28 of the EU General Data Protection Regulation. It covers the data you record about other people, such as your tenants: names, contact details, tenancy details and documents.',
        ),
        ul(
          [
            strong('You are the controller.'),
            ' You decide what data you record and how long you keep it. Record only what is needed: for example a tenant’s phone number and email only if you use them. A lease usually contains the tenant’s personal identity code.',
          ],
          [
            strong('Retention.'),
            ' We recommend keeping a tenancy’s data for about six years after the tenancy ends, because the tax authority may audit the taxation during that time. Kotivalo keeps the data until you delete it, the flat or your account.',
          ],
          [
            strong('Visibility.'),
            ' A flat’s data and documents are visible to everyone the flat is shared with, including members whose ownership share is 0 %.',
          ],
          [
            strong('Recording rights.'),
            ' An owner can give a member recording rights. Such a member records the flat’s data, the tenants’ data included, on the owners’ behalf, and the owners stay the controllers.',
          ],
          [
            strong('Kotivalo processes the data'),
            ' only to provide the service to you and on your written instructions, which are these terms and the app’s functions. The administrator is committed to keeping the data confidential.',
          ],
          [
            strong('Subprocessors.'),
            ' Kotivalo uses the service providers named in the ',
            link('privacy notice', '/privacy'),
            ' (Cloudflare and Resend). Tenants’ data is stored in Cloudflare’s database and file storage in the EU. New subprocessors are announced with a new version of the terms, and you can object to the change by deleting your account.',
          ],
          [
            strong('Security.'),
            ' Data is transferred encrypted, files are private and can be reached only by a signed-in user who has access to the flat.',
          ],
          [
            strong('Assistance.'),
            ' You can answer a tenant’s requests yourself: correct and delete the data in the app and download it from the account page. Kotivalo assists with other requests and tells you without undue delay of a personal data breach that concerns the data you have recorded.',
          ],
          [
            strong('Ending.'),
            ' When you delete a flat, its data is deleted. When you delete your account, the flats nobody else has owned are deleted; in other flats the data stays with the other owners. Deleted data leaves the backups within 30 days.',
          ],
        ),
      ],
    },
    {
      heading: 'Changing the terms',
      blocks: [
        p(
          'A new version of the terms is shown to you for acceptance the next time you use the service. If you don’t accept it, you can still download your data and delete your account.',
        ),
      ],
    },
    {
      heading: 'Governing law',
      blocks: [p('These terms are governed by Finnish law.')],
    },
  ],
}
