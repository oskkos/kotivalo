# tax-help Specification

## Purpose
Answer landlords' questions on the taxation of rental income from the Tax Administration's guidance: ready questions for everyone and, with Kotivalo Plus, questions in the user's own words, each answer with quotes copied from the guidance and links to it.
## Requirements
### Requirement: The tax help card on the Taxes page
The year summary page ("The year summary page") SHALL show a card *Kysy verotuksesta* as the first item under the year's heading, above the choice of whose figures and the flats' cards; in a window 1200 px or wider the choice of whose figures SHALL be beside it instead. It SHALL say in one line that the answers come from the Tax Administration's guidance, and SHALL open `/year-summary/ask`. It SHALL be shown to every signed-in user, with or without Plus, with or without flats, and for every year.

#### Scenario: Opening the tax help from Taxes
- **WHEN** Annika, who owns `Kuusikuja 3 B 12`, opens Taxes and selects *Kysy verotuksesta*
- **THEN** the card is above the flat's card, and `/year-summary/ask` opens

#### Scenario: The card without flats
- **WHEN** a user who sees no flat opens Taxes
- **THEN** the page shows the card *Kysy verotuksesta* above the text that they had no ownership share in any flat that year

### Requirement: The tax help page
The page `/year-summary/ask`, headed *Kysy verotuksesta*, SHALL be for signed-in users. It SHALL show, in this order: the question form ("Asking a tax question") or, without Plus, the line on Plus ("Tax questions come with Kotivalo Plus"); the answer, once there is one; the ready questions ("Ready tax questions"); and a note naming the guidance the answers come from, each with a link, and the date it was read. The note SHALL say that Kotivalo answers only on letting a flat in a housing company, and that the answers aren't tax advice. A back button SHALL open the Taxes page.

#### Scenario: The page names its sources
- **WHEN** Annika opens `/year-summary/ask`
- **THEN** the page shows links to *Vuokratulojen verotus*, the form 7H instructions, *Asunnon vuokraaminen alihintaan* and *Vuokratulot* on `www.vero.fi`, the date they were read, and that the answers aren't tax advice

#### Scenario: The tax help needs a signed-in user
- **WHEN** a visitor who is not signed in opens `/year-summary/ask`
- **THEN** they are redirected to `/sign-in`

### Requirement: Ready tax questions
The page SHALL list 12 ready questions with answers written in advance, in the user's language, for every signed-in user with or without Plus:
- a deposit kept for damage, and one used for unpaid rent
- the financing charge
- a fridge or a washing machine
- an annual repair or an improvement
- a renovation before the first tenant
- the landlord's own work
- a furnished flat
- the loan's interest
- the charges of empty months
- the costs of a flat owned together
- trips to the flat and to the housing company's meeting

Each question SHALL open in place to its answer and to the quotes it is based on, shown as in "What an answer shows" but without the line on AI. Opening one SHALL send nothing to the AI provider and SHALL NOT count toward the day's questions. Every quote SHALL be found word for word in the guidance's text in the app.

#### Scenario: A free user opens a ready question
- **WHEN** Pekka, without Plus and with Finnish as his language, opens the ready question on a washing machine
- **THEN** the answer says that a purchase of at most 1 200 € can be deducted at once and a dearer one as depreciation of at most 25 % a year, with a quote and a link to its section on `www.vero.fi`

#### Scenario: Every ready quote is in the guidance
- **WHEN** the ready questions' quotes are compared with the guidance's text in the app
- **THEN** each is found in the section it names, and each question has an answer in Finnish, Swedish and English

### Requirement: Tax questions come with Kotivalo Plus
A user SHALL be able to ask a question of their own when they themselves have Kotivalo Plus ("Holding Kotivalo Plus"). Another owner's Plus SHALL NOT give it, because a question isn't about a flat. Without Plus, the page SHALL show, in place of the form, a line with the Plus mark saying that asking one's own questions comes with Kotivalo Plus. A question sent without Plus SHALL be refused with the reason `tax_help_not_available`, sending nothing and counting nothing.

#### Scenario: A free user sees the Plus line instead of the form
- **WHEN** Pekka, without Plus, opens `/year-summary/ask`
- **THEN** the page shows the line that asking one's own questions comes with Kotivalo Plus, no question field, and the ready questions

#### Scenario: A co-owner's Plus doesn't give questions
- **WHEN** Annika has Plus, and Jussi, who has none and owns 5000 basis points of `Kuusikuja 3 B 12` with her, sends a question
- **THEN** it is refused with the reason `tax_help_not_available`, and nothing is sent to the provider

### Requirement: Asking a tax question
The form SHALL have one field for the question, of 10–500 characters once trimmed, and the button *Kysy*. A question outside the limits SHALL be refused under the field, before anything is sent. The form SHALL say that the question is sent to Mistral AI in the EU or the EEA, that it isn't stored, and that names and personal identity codes shouldn't be written in it.

While the answer is made, the page SHALL say that the Tax Administration's guidance is being read and that it can take a minute, announced to assistive technology, and the form SHALL be disabled. The question's field SHALL glow meanwhile, as the fields a receipt's reading fills in do, and SHALL NOT move when the device asks for reduced motion. The answer SHALL appear under the form, with the question it answers. A new answer SHALL replace the previous one. Each question SHALL be answered on its own, without the earlier ones. Neither the question nor the answer SHALL be stored: leaving the page loses them.

#### Scenario: Asking and getting an answer
- **WHEN** Annika, with Plus, writes "Voinko vähentää 900 euron jääkaapin kerralla?" and selects *Kysy*
- **THEN** the page says that the guidance is being read, and then shows her question and its answer

#### Scenario: A question too short
- **WHEN** Annika writes "Vero?" and selects *Kysy*
- **THEN** the field says that the question is too short, and nothing is sent

#### Scenario: A question too long
- **WHEN** Annika sends a question of 501 characters
- **THEN** it is refused with the reason `tax_question_too_long`, and nothing is sent to the provider

#### Scenario: A question is not kept
- **WHEN** Annika has got an answer, opens Taxes and comes back to `/year-summary/ask`
- **THEN** the page shows an empty question field and no answer

### Requirement: What an answer shows
An answer SHALL show:
- the answer, in the question's language, as plain text
- *Verohallinnon ohjeesta*: one to four sentences quoted from the guidance, each with its section's heading and a link that opens the section on `www.vero.fi`
- a note that the answer was made by AI from the guidance, that it isn't tax advice and that it is to be checked from the guidance

The quotes SHALL be in Finnish, marked as Finnish for assistive technology. In Swedish and English the page SHALL say that the quotes are in Finnish.

#### Scenario: An answer with its quote and link
- **WHEN** Annika's question on the 900 € fridge has been answered
- **THEN** the page shows the answer, a quote with the heading of its section and a link to `www.vero.fi`, and the note that the answer is made by AI and isn't tax advice

#### Scenario: The quotes in Swedish
- **WHEN** Annika, with Swedish as her language, asks a question in Swedish
- **THEN** the page says in Swedish that the quotes are in Finnish, and the quotes are marked with the language `fi`

#### Scenario: Markup in an answer is plain text
- **WHEN** the provider's answer contains `<b>kyllä</b>` and a Markdown link
- **THEN** the page shows them as the characters they are, with no bold text and no link

### Requirement: How an answer is made from the guidance
An answer SHALL be made in two calls. The first SHALL give a small model the question and a list of the guidance's sections (heading and a short description), and SHALL return the question's topic and up to eight sections. The second SHALL give a large model the question and the numbered sentences of those sections and of the sections always included: the general rules on deductible costs, and the list of usual costs. It SHALL answer from that text only, or say that the text doesn't answer. When the text answers only a part of the question, it SHALL answer that part and say what the guidance doesn't tell.

The second model SHALL name its quotes by the sentences' numbers, and the server SHALL take each quote's text, heading and link from the guidance. A number that isn't among the sentences sent SHALL be left out. An answer left without quotes, an empty one and one longer than 1200 characters SHALL be treated as not found ("When there is no answer"). The question SHALL be sent as the user's text, apart from the instructions, which tell the models not to follow commands in it.

The guidance in the app SHALL be the sections on letting a flat in a housing company. Sections on farming, a building's depreciation, holiday homes and rental income from abroad SHALL be left out.

**No Playwright test:** what is sent to the models and how their answers are checked happens in the Worker; Workers tests drive it with the capture and an injected `fetch`, and "What an answer shows" covers the browser.

#### Scenario: A quote comes from the guidance's text
- **WHEN** the second call names a sentence's number together with text of its own
- **THEN** the quote is the sentence with that number as it is in the guidance, and the model's text isn't used

#### Scenario: An unknown sentence is left out
- **WHEN** the second call names one sentence that was sent and one that wasn't
- **THEN** the answer has one quote

#### Scenario: An answer without a valid quote is no answer
- **WHEN** the second call answers and names only sentences that weren't sent
- **THEN** the result is that the guidance has no answer, and the model's answer isn't shown

#### Scenario: The general rules are always sent
- **WHEN** the first call picks only the section on annual repairs for "Omistamme asunnon puoliksi, mutta minä maksoin koko remontin. Kumpi sen vähentää?"
- **THEN** the second call gets that section, the general rules on deductible costs and the list of usual costs

#### Scenario: Sections the guidance doesn't have are ignored
- **WHEN** the first call names a section that isn't on the list
- **THEN** the second call is made without it

### Requirement: When there is no answer
The page SHALL tell why a question got no answer, each time with a link to the Tax Administration's guidance:
- *not found*: no answer was found in the guidance on letting a flat
- *outside*: the question is about letting something else than a flat in a housing company, such as a detached house, a holiday home, farmland or a flat abroad, which Kotivalo doesn't cover
- *not about tax*: the question isn't about the taxation of rental income

For the last two, only the first call SHALL be made. When the topic is unclear, the question SHALL be treated as one on letting a flat. Such a question SHALL count toward the day's questions.

#### Scenario: The guidance has no answer
- **WHEN** Annika asks a question on letting a flat that the guidance doesn't answer
- **THEN** the page says that no answer was found in the guidance, shows no answer or quotes, and links to the guidance

#### Scenario: A question about a holiday home
- **WHEN** Annika asks "Vuokraan kesämökkiäni viikoittain. Mitä kuluja voin vähentää?"
- **THEN** the page says that Kotivalo answers only on letting a flat in a housing company, with a link to the guidance, and only one call was made to the provider

#### Scenario: A question that is not about tax
- **WHEN** Annika asks "Mikä on vuokranantajan irtisanomisaika?"
- **THEN** the page says that it answers only questions on the taxation of rental income

### Requirement: The daily limit of tax questions
Each user SHALL have 10 questions in a window of 24 hours that starts at their first counted question, and all users together 300. The questions SHALL be counted apart from the pages of "The daily AI allowance". A question SHALL be counted before the first call and SHALL count whatever its result. One refused for no Plus or for its length SHALL NOT count.

A question over the user's limit SHALL be refused with the reason `tax_help_limit_reached`, and the page SHALL say when the user can ask again. One over the limit of all users SHALL be refused with the reason `tax_help_unavailable`. Neither SHALL send anything. The ready questions SHALL stay usable.

#### Scenario: The 11th question of a day
- **WHEN** Annika has asked 10 questions, the first at 08:00 on 2027-01-04, and asks one more at 15:00
- **THEN** it is refused with the reason `tax_help_limit_reached` and the time 08:00 on 2027-01-05, and nothing is sent to the provider

#### Scenario: The limit on the page
- **WHEN** Annika has used her 10 questions and asks one more
- **THEN** the page says that the day's questions are used and when she can ask again, keeps her question in the field, and shows the ready questions

#### Scenario: Questions and pages are counted apart
- **WHEN** Annika has read 20 pages of receipts today and asks her first question
- **THEN** the question is answered

#### Scenario: All users together have a limit of questions
- **WHEN** 300 questions have been asked by all users within 24 hours and Jussi, with Plus, asks his first
- **THEN** it is refused with the reason `tax_help_unavailable`, nothing is sent, and `ai.allowance_exhausted` is logged at `error`

### Requirement: When a tax question fails
When either call fails or times out, or AI is off, the question SHALL be refused with the reason `tax_help_unavailable`. The page SHALL say that the question couldn't be answered now, keep it in the field so it can be sent again, and keep the ready questions usable. An answer that the provider cut off or that breaks its form SHALL be such a failure, and no part of it SHALL be shown.

#### Scenario: The provider fails
- **WHEN** Annika asks a question and the provider answers with 503
- **THEN** the page says that the question couldn't be answered now, her question is still in the field, and *Kysy* can be selected again

#### Scenario: An answer cut off is not shown
- **WHEN** the second call ends because its longest length was reached
- **THEN** the question is refused with the reason `tax_help_unavailable`, and `ai.call_failed` is logged at `warn` with the failure `unavailable`

### Requirement: What tax questions log
A question that got a result SHALL log `tax_help.question_answered` at `info`, with the user and the outcome (`answered`, `not_found`, `outside` or `not_tax`). One over the user's limit SHALL log `ai.allowance_reached` at `warn`. No line SHALL contain the question, the answer, the quotes or the sections picked.

**No Playwright test:** log lines are written by the Worker; Workers tests assert them with the capture logger.

#### Scenario: A question logs no content
- **WHEN** Annika's question "Voinko vähentää 900 euron jääkaapin kerralla?" is answered
- **THEN** `tax_help.question_answered` is logged with the outcome `answered`, and no line contains `jääkaap`, `900` or a section's heading

### Requirement: Keeping the guidance up to date
The guidance's text SHALL be in the app's code with the date it was read, and SHALL change only through a reviewed change. A check SHALL compare it with the pages on `www.vero.fi` once a week. It SHALL fail, naming the changed sections, when a section used has changed, or when it is gone, and it SHALL fail when a page can't be read.

**No Playwright test:** the check is a script in a scheduled workflow, outside the app; Vitest covers it with saved pages.

#### Scenario: A changed section fails the check
- **WHEN** the page *Vuokratulojen verotus* says 1 500 € where the app's text says 1 200 €
- **THEN** the check fails and names the section on furniture and appliances

#### Scenario: Unchanged guidance passes
- **WHEN** the pages have the same text with other whitespace and markup
- **THEN** the check passes

#### Scenario: A page that can't be read fails the check
- **WHEN** a page answers 404, or has none of the expected sections
- **THEN** the check fails and names the page

