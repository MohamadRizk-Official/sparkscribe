# API endpoints

One page per serverless function in `api/`. All of them need a signed-in user (a Supabase access token in `Authorization: Bearer …`), except the Stripe webhook, which Stripe calls with a signed body. Shared request helpers are described in [../modules/server-http.md](../modules/server-http.md).

| endpoint | guide |
|---|---|
| `POST /api/ask` | [ask.md](ask.md) |
| `GET/POST /api/insights` | [insights.md](insights.md) |
| `POST /api/tools` | [tools.md](tools.md) |
| `POST /api/across` | [across.md](across.md) |
| `POST /api/billing` | [billing.md](billing.md) |
| `POST /api/stripe-webhook` | [stripe-webhook.md](stripe-webhook.md) |

Every failure answers `{ error, code }`; the codes and their statuses are listed in [../API-ERROR-CODES.md](../API-ERROR-CODES.md).

## How the handlers are tested

The functions are plain `(req, res)` handlers, so the tests call them directly with small stand-in request and response
objects (no server, no Supabase, no AI provider):

- `tests/api-method-guards-test.mjs`: the wrong HTTP method is refused first (405 with `Allow: POST` for `tools` and
  `across`; 405 JSON, never a stream, for `ask`, `billing` and `stripe-webhook`), and nothing touches the network.
- `tests/api-input-validation-test.mjs`: with sign-in stubbed, a missing token is 401 without asking Supabase, a
  malformed transcript or quiz id is 400 `bad_request`, and `across` rejects an unknown action.

Behaviour behind those checks (the AI service, billing, grounding) has its own tests, listed in
[../testing/test-index.md](../testing/test-index.md).
