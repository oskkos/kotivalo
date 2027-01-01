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
          'The free version is provided as is, without any warranty that it works, is available or is free of errors. The administrator is not liable for damage caused by using the free version or by its being unavailable, unless mandatory law requires otherwise.',
        ),
        p(
          'The statutory liability for defects applies to Kotivalo Plus. It is described in the terms of sale of Kotivalo Plus.',
        ),
        p(
          'Download your data from the account page regularly if you want to keep a copy of your own.',
        ),
      ],
    },
    {
      id: 'myyntiehdot',
      heading: 'Terms of sale of Kotivalo Plus',
      blocks: [
        p(
          'These terms apply to buying Kotivalo Plus. The other terms of use apply to Plus too.',
        ),
        ul(
          [strong('Seller.'), ' ', seller, ', ', support, '.'],
          [
            strong('What you buy.'),
            ' What Kotivalo Plus includes and its limits of use are told on the purchase page and in the order confirmation. You get Plus when the payment has been confirmed. Kotivalo works in an up-to-date browser and needs an internet connection.',
          ],
          [
            strong('Price.'),
            ' The price is the one shown on the purchase page and in the order confirmation. The price of a paid period doesn’t change.',
          ],
          [
            strong('Changing the price.'),
            ' The seller may raise the price of a running subscription only if the costs of providing Kotivalo Plus rise: the prices of server, AI, email or payment services, or value added tax or another tax on the sale. A rise is at most the rise of the costs and at most 10% a year. If these costs fall substantially, the price is lowered accordingly. The change and its reason are told by email at least a month before it takes effect, and the new price is charged at the next renewal at the earliest. If you don’t accept the new price, you can end the subscription before it.',
          ],
          [
            strong('Payment.'),
            ' You pay by card in advance, for a year or a month at a time. Stripe handles the payment. When the subscription renews, the payment is charged to the same card. If the charge fails, it is tried again, and you keep Plus meanwhile. If the payment doesn’t succeed on the new tries either, the subscription ends.',
          ],
          [
            strong('Duration and ending.'),
            ' The subscription continues until you end it. You can end it at any time on the account page, and you keep Plus until the end of the paid period. When you end the subscription yourself, the unused time is not refunded. Deleting your account ends the subscription at once.',
          ],
          [
            strong('Withdrawal.'),
            ' You can withdraw from the purchase within 14 days without giving a reason, and you get the whole payment back. The instructions and the form are in the ',
            link('next section', '#peruuttaminen'),
            '.',
          ],
          [
            strong('Defects.'),
            ' The seller has a statutory liability for defects in the digital service. If Plus doesn’t work as promised, write to ',
            support,
            '. You have the right to require that the defect is put right. If it isn’t, you can by law require a price reduction or cancel the contract. You may also have a right to damages.',
          ],
          [
            strong('Changes to the service.'),
            ' Kotivalo Plus may be changed if the law or a decision or instruction of an authority requires it, if it is needed for data security or to prevent misuse, if a service provider or source of information that a feature needs changes or stops, or when a feature is improved or replaced with a corresponding one. The daily limits of the AI features may be lowered if the costs of using AI rise substantially. A change costs you nothing, and it is told in the app. If a change harms your use more than slightly, we tell you by email at least 30 days ahead. You can then cancel the contract within 30 days of the notice or of the change, whichever is later.',
          ],
          [
            strong('Changes to the terms.'),
            ' If you don’t accept a new version of the terms of use, you can cancel the contract. In that case write to ',
            support,
            ' before you delete your account: we end the subscription and refund the price of the unused time. You get the refund even if you have already deleted your account.',
          ],
          [
            strong('When unused time is refunded.'),
            ' You get the price of the unused time back if you cancel the contract for a reason given above, if Kotivalo or Kotivalo Plus is closed down or if the administrator closes your account. Closing down is told by email at least 30 days ahead.',
          ],
          [
            strong('Disputes.'),
            ' First contact ',
            support,
            '. If the matter isn’t resolved, you get help from consumer advice (',
            link(
              'kkv.fi/en/consumer-affairs',
              'https://www.kkv.fi/en/consumer-affairs/consumer-advisory-services/',
            ),
            ') and you can take it to the Consumer Disputes Board (',
            link('www.kuluttajariita.fi', 'https://www.kuluttajariita.fi/en/'),
            ').',
          ],
        ),
      ],
    },
    {
      id: 'peruuttaminen',
      heading: 'Withdrawing from a purchase of Kotivalo Plus',
      blocks: [
        p(strong('Right of withdrawal')),
        p(
          'You have the right to withdraw from this contract within 14 days without giving any reason.',
        ),
        p(
          'The withdrawal period will expire after 14 days from the day of the conclusion of the contract.',
        ),
        p(
          'To exercise the right of withdrawal, you must inform us (',
          seller,
          ', ',
          support,
          ') of your decision to withdraw from this contract by an unequivocal statement (e.g. a letter sent by post or email). You may use the attached model withdrawal form, but it is not obligatory.',
        ),
        p(
          'You can also exercise your right of withdrawal online at ',
          link('kotivalo.app/account', '/account'),
          ' (on the account page, Withdraw from the purchase). If you use this online feature, we will send you an acknowledgement of receipt of the withdrawal on a durable medium (e.g. by email), including its content and the date and time of its submission, without undue delay.',
        ),
        p(
          'To meet the withdrawal deadline, it is sufficient for you to send your communication concerning your exercise of the right of withdrawal before the withdrawal period has expired.',
        ),
        p(strong('Effects of withdrawal')),
        p(
          'If you withdraw from this contract, we shall reimburse to you all payments received from you, including the costs of delivery (with the exception of the supplementary costs resulting from your choice of a type of delivery other than the least expensive type of standard delivery offered by us), without undue delay and in any event not later than 14 days from the day on which we are informed about your decision to withdraw from this contract. We will carry out such reimbursement using the same means of payment as you used for the initial transaction, unless you have expressly agreed otherwise; in any event, you will not incur any fees as a result of such reimbursement.',
        ),
        withdrawalFormBlock,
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
            ' (Cloudflare, Resend and Mistral AI). Tenants’ data is stored in Cloudflare’s database and file storage in the EU. New subprocessors are announced with a new version of the terms, and you can object to the change by deleting your account.',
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
