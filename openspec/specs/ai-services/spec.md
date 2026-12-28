# ai-services Specification

## Purpose
How the app reads a document with an AI provider: where it is sent, what is logged and how much may be read in a day.
## Requirements
### Requirement: Where AI processing happens
Kotivalo's AI features SHALL send what they read only to Mistral AI's EU endpoint `https://api.eu.mistral.ai`, with the file or the question inside the request: a document to `/v1/ocr`, and a tax question to `/v1/chat/completions` ("How an answer is made from the guidance"). They SHALL NOT use Mistral's Files API, batch jobs or a model in public preview, which the organization's zero data retention doesn't cover. A tax question SHALL be sent without a prompt cache key. The addresses SHALL be fixed in the code, not settings.

A PDF SHALL be read from its first pages only, as many as the feature asks for: at most its own limit (four for a receipt, 12 for a housing company paper), and fewer when the user's allowance has fewer left ("The daily AI allowance"). The request SHALL name those pages.

The setting `AI_PROVIDER` SHALL choose the provider:
- `mistral`: production and staging, with the secret `MISTRAL_API_KEY`
- `capture`: local runs, tests and CI. No request leaves the Worker; the provider answers with fixed answers and keeps what it was sent in memory.
- `stored`: the demo ("The demo shares nothing with production"). The AI features are shown with the readings already stored, there is no provider, and a new reading or question fails without a request leaving the Worker.
- `off`: no AI feature is offered

Production SHALL use neither `capture` nor `stored`.

**No Playwright test:** the provider is a setting and its requests are the Worker's own; Workers tests check the requests with an injected `fetch`, and the configuration test checks the settings.

#### Scenario: A reading goes to the EU endpoint
- **WHEN** a JPEG is read with `AI_PROVIDER` `mistral`
- **THEN** one `POST` request goes to `https://api.eu.mistral.ai/v1/ocr`, with the model `mistral-ocr-4-1` and the image as a base64 `data:image/jpeg` URL in its body, and no other address is called

#### Scenario: A PDF is read from its first four pages
- **WHEN** a receipt PDF of six pages is read with `AI_PROVIDER` `mistral`
- **THEN** the request names the pages `0`, `1`, `2` and `3` only

#### Scenario: A housing company paper is read from its first 12 pages
- **WHEN** a housing company paper's PDF of 36 pages is read with `AI_PROVIDER` `mistral` by a user who has read nothing today
- **THEN** the request names the pages `0` to `11` only

#### Scenario: Tests never call Mistral
- **WHEN** a JPEG is read with `AI_PROVIDER` `capture`
- **THEN** no request leaves the Worker, and the captured readings hold one reading of the type `image/jpeg`

#### Scenario: Production reads with Mistral
- **WHEN** the production environment's settings are read
- **THEN** `AI_PROVIDER` is `mistral`, and `MISTRAL_API_KEY` is among its required secrets

#### Scenario: AI can be turned off
- **WHEN** `AI_PROVIDER` is `off` and a reading is asked for
- **THEN** it is refused with the reason `reading_unavailable`, and nothing is sent

#### Scenario: A tax question goes to the EU endpoint
- **WHEN** a tax question is asked with `AI_PROVIDER` `mistral`
- **THEN** two `POST` requests go to `https://api.eu.mistral.ai/v1/chat/completions`, the first with the model `mistral-small-2603` and the second with `mistral-large-4-0`, without a prompt cache key, and no other address is called

#### Scenario: The demo shows stored readings and makes none
- **WHEN** `AI_PROVIDER` is `stored`
- **THEN** a housing company paper with a stored reading shows its reading card, and a call to the provider fails without a request leaving the Worker

### Requirement: The daily AI allowance
Each user SHALL have an AI allowance of 20 pages a day, shared by every AI feature that reads documents. Tax questions SHALL have a limit of their own ("The daily limit of tax questions") and use no pages. An image SHALL count as one page, and a PDF as the pages read from it. One page SHALL be counted before the file is sent; what is then left of the user's allowance, that page included, SHALL cap the pages asked for ("Where AI processing happens"), and the rest of the pages read SHALL be counted once the provider has told how many it read. A reading SHALL therefore not go over the user's allowance. The window SHALL start at the user's first counted page and last 24 hours. All users together SHALL have 3000 pages in a window of 24 hours.

A reading over the user's allowance SHALL be refused with the reason `reading_limit_reached` and the time the user's window ends. One over the cap of all users SHALL be refused with the reason `reading_unavailable`, because the user's own allowance isn't used up. Neither SHALL send anything, and the refused pages SHALL still count. A reading the feature refuses before the allowance (no Plus, no access, a file of the wrong type or too large) SHALL NOT count. A reading that the provider fails SHALL count as one page.

**No Playwright test:** the windows need a fixed clock and the shared cap 3000 pages, so Workers tests count them; the browser test of "When a receipt can't be read" uses up one user's allowance.

#### Scenario: The 21st page of a day is refused
- **WHEN** Annika's first reading was at 08:00 on 2027-01-04, she has read 20 images since, and she reads one more at 15:00
- **THEN** it is refused with the reason `reading_limit_reached` and the time 08:00 on 2027-01-05, and nothing is sent to the provider

#### Scenario: A PDF counts as the pages read
- **WHEN** Annika has read 16 images today, reads a receipt PDF of six pages and then an image
- **THEN** the PDF is read from four pages and counts as 4, and the image is refused with the reason `reading_limit_reached`

#### Scenario: A PDF of one page counts as one
- **WHEN** Annika has read 18 images today, reads a PDF of one page and then an image
- **THEN** both readings are made

#### Scenario: The last reading stays within the allowance
- **WHEN** Annika has read 19 images today and reads a receipt PDF of four pages
- **THEN** the request names the page `0` only, the PDF counts as 1 page, and her allowance is used up without going over

#### Scenario: The allowance caps a housing company paper's pages
- **WHEN** Annika has read 17 images today and reads a housing company paper's PDF of 11 pages
- **THEN** the request names the pages `0`, `1` and `2`, and the PDF counts as 3 pages

#### Scenario: The allowance comes back after 24 hours
- **WHEN** Annika's first reading was at 08:00 on 2027-01-04, she used her 20 pages that day, and she reads an image at 08:00 on 2027-01-05
- **THEN** the reading is made

#### Scenario: One user's readings don't use another's
- **WHEN** Annika has used her 20 pages today and Jussi reads his first image
- **THEN** Jussi's reading is made

#### Scenario: All users together have a cap
- **WHEN** 3000 pages have been read by all users within 24 hours and Jussi reads his first image of the day
- **THEN** it is refused with the reason `reading_unavailable`, nothing is sent to the provider, and `ai.allowance_exhausted` is logged at `error`

#### Scenario: A refused flat doesn't count
- **WHEN** Pekka sends 25 readings for a flat no Plus covers, then gets Plus and reads an image
- **THEN** the reading is made

### Requirement: When the AI provider fails
A call to the provider SHALL time out after 20 seconds, or after 45 seconds for a housing company paper ("Reading a charge invoice"), whose 12 pages can take longer. For a tax question, the call that picks the sections SHALL time out after 10 seconds and the call that answers after 90, because a broad question can take a minute. No call SHALL be retried. The failure SHALL be classed:
- `rate_limited`: the provider answers 429
- `unavailable`: it answers 5xx, times out or can't be reached
- `rejected`: it answers 400 or 422, e.g. for a file it can't read
- `unauthorized`: it answers 401 or 403
- `quota`: it answers 402, the account's credits or spending limit being used up

Every failure of a reading SHALL be refused with the reason `reading_unavailable`, and the feature SHALL then work as it does without a reading. A tax question's failure SHALL be refused with the reason `tax_help_unavailable` ("When a tax question fails").

**No Playwright test:** the provider's answers are faked in Workers tests; what the user sees is in "When a receipt can't be read".

#### Scenario: A slow provider times out
- **WHEN** the provider has not answered a receipt's reading in 20 seconds
- **THEN** the reading is refused with the reason `reading_unavailable`, and `ai.call_failed` is logged at `warn` with the failure `unavailable`

#### Scenario: A key the provider refuses is an error
- **WHEN** the provider answers a reading with 401
- **THEN** the reading is refused with the reason `reading_unavailable`, and `ai.call_failed` is logged at `error` with the failure `unauthorized`

#### Scenario: Used-up credits are an error
- **WHEN** the provider answers a reading with 402
- **THEN** the reading is refused with the reason `reading_unavailable`, and `ai.call_failed` is logged at `error` with the failure `quota`

#### Scenario: A file the provider can't read is a warning
- **WHEN** the provider answers a reading with 422
- **THEN** the reading is refused with the reason `reading_unavailable`, and `ai.call_failed` is logged at `warn` with the failure `rejected`

#### Scenario: A housing company paper waits longer
- **WHEN** the provider answers the reading of a housing company paper after 30 seconds
- **THEN** the reading is returned and `ai.call_succeeded` is logged

#### Scenario: A housing company paper times out after 45 seconds
- **WHEN** the provider has not answered the reading of a housing company paper in 45 seconds
- **THEN** the reading is refused with the reason `reading_unavailable`, and `ai.call_failed` is logged at `warn` with the failure `unavailable`

#### Scenario: A tax question's answer times out
- **WHEN** the provider has picked the sections of a tax question but has not answered it in 90 seconds
- **THEN** the question is refused with the reason `tax_help_unavailable`, and `ai.call_failed` is logged at `warn` with the failure `unavailable`

### Requirement: What AI calls log
Each call to the provider SHALL log `ai.call_succeeded` at `info`, or `ai.call_failed` at `warn` (`rate_limited`, `unavailable`, `rejected`) or `error` (`unauthorized`, `quota`). Both lines SHALL name the feature, the model and the duration; a success also names the pages the provider counted or, for a tax question, the tokens in and out, and a failure its class. A reading over the user's allowance SHALL log `ai.allowance_reached` at `warn`, and one over the cap of all users `ai.allowance_exhausted` at `error`.

No line SHALL contain the file, the question, the provider's answer, the API key, or any value read from the file: amounts, dates, names, addresses, vendors or descriptions.

**No Playwright test:** log lines are written by the Worker; Workers tests assert them with the capture logger.

#### Scenario: A reading logs no content
- **WHEN** Annika's receipt of 64,15 € from Rauta-Esimerkki Oy dated 14.11.2026 is read
- **THEN** `ai.call_succeeded` is logged with the feature `receipt`, the model `mistral-ocr-4-1`, 1 page and a duration, and no line contains `64.15`, `6415`, `2026-11-14` or `Rauta-Esimerkki`

#### Scenario: Reaching the allowance is a warning
- **WHEN** Annika's reading is refused because she has used her 20 pages today
- **THEN** `ai.allowance_reached` is logged at `warn` with her user id

#### Scenario: A tax question's calls log their tokens
- **WHEN** a tax question is answered
- **THEN** `ai.call_succeeded` is logged twice, with the features `tax_help_sections` and `tax_help_answer`, their models, tokens and durations, and no line contains the question or the answer

