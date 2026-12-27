## MODIFIED Requirements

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
