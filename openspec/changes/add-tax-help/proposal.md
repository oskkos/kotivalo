## Why

A landlord's tax questions ("Voinko vähentää tämän?", "Mitä teen vakuudelle, jota en palauttanut?") have an answer in the Tax Administration's guidance, but the guidance is about 120 000 characters long and written for every kind of rental income. Kotivalo can find the right passage, say in a few lines what it means and show the passage itself (#137).

The decisions were made on #137 on 2026-12-26. Mistral answers from the guidance's own text, without a search index. A small model first picks the relevant sections and a large one answers from them only. The two were tested the same day with 40 made-up questions (`~/verotesti/`, about $1.20 in all): about 1 cent and 6–19 seconds a question. The test also gave a confidently wrong answer with genuine quotes, because a needed section wasn't picked; the general sections are therefore always included (design.md, decisions 2 and 3).

## What Changes

- **A new page *Kysy verotuksesta*** (`/year-summary/ask`), opened from a card at the top of the Taxes page. Everyone signed in can open it.
- **Ready questions, free for everyone**: 12 common questions with answers written in advance and reviewed by the user, each with quotes from the guidance and links to it. They cost nothing to show.
- **Own questions, with Kotivalo Plus**: the user writes a question and gets a short answer in the question's language, with one to four sentences quoted word for word from the guidance, each with a link to its section. The server copies the quotes from the guidance's text, so the model can't invent one.
- **It says when it can't answer**: when the guidance doesn't cover the question, when it is about something other than letting a flat (a holiday home, a detached house, farmland, a flat abroad), and when it isn't about the taxation of rental income at all.
- **A note with every answer**: it is made by AI from the Tax Administration's guidance, it isn't tax advice, and it is to be checked from the guidance.
- **10 questions a day for each user** and 300 for all users together, counted apart from the 20 pages a day for reading documents.
- **Questions and answers aren't stored or logged.**
- **The guidance is in the app's code**, with the date it was read. A weekly check fails when the Tax Administration has changed it.

Not in this change: Swedish or English versions of the guidance (the quotes are in Finnish for everyone), a conversation that remembers the previous question, answers based on the user's own figures, links from the entry form's tax hints or a flat's form 7H page, a history of questions, and retrying with the whole guidance when no answer is found.

## Capabilities

### New Capabilities

- `tax-help`: the page, its ready questions, asking an own question, what an answer holds, when there is none, the daily limit, and keeping the guidance up to date

### Modified Capabilities

- `ai-services`:
  - "Where AI processing happens": questions go to the EU endpoint's chat address, besides the documents
  - "The daily AI allowance": it is for the features that read documents; questions have their own limit
  - "When the AI provider fails" and "What AI calls log": the same rules for a question
- `plus`:
  - "The Kotivalo Plus card on the account page" and "The Plus mark in the app": tax questions are part of Plus
- `plus-subscription`:
  - "The purchase page": tax questions are a benefit
- `privacy`:
  - "The privacy notice": a question's text goes to Mistral AI and isn't kept
  - "The terms of use": an answer is an aid, not tax advice
- `accessibility`:
  - "Automated accessibility check of the pages": the new page is scanned

## Impact

- **Tables**: none added or altered, no migration. The limits use the existing counters of `consumeLimit`.
- **UI screens**: the Taxes page gets a card at the top, and *Kysy verotuksesta* is new. The Design canvas has neither.
- **Code**: a new `features/tax-help/`; `server/ai/ai.ts` and `server/platform/ai.server.ts` (asking a question, besides reading a document); the messages in three languages; the privacy notice and the terms; a new guide page.
- **Scripts and CI**: a script that fetches the guidance and one that evaluates the answers with the real models, and a weekly workflow that checks whether the guidance has changed.
- **Dependencies and secrets**: none new. The same `MISTRAL_API_KEY`.
- **Personal data**: a question may contain personal data if the user writes it. It goes to the existing subprocessor and is neither stored nor logged. The privacy notice and the record of processing say so (`PRIVACY_DATE`).
- **`TERMS_VERSION` is raised** (5 to 6), because the terms now say that an answer isn't tax advice. Every user is asked to accept again.
- **Cost**: about 1 cent a question, so a user's 10 questions are at most about 10 cents a day and everyone's 300 about $3.
