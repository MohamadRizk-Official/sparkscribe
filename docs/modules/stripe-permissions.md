# Stripe key permission checker (`scripts/stripe-permissions.mjs`)

Works out which Stripe permissions a restricted API key has, without changing anything in the account. It is a library used by the Stripe setup and check scripts; it makes no requests until a caller passes in a Stripe client. Covered by `tests/stripe-permissions-test.mjs`, `tests/stripe-permissions-helpers-test.mjs` and `tests/stripe-auth-test.mjs`.

## Two key roles
- **SETUP** (`SETUP`): a temporary key for the setup script. It needs Products, Prices, Coupons, Customer portal and Webhook Endpoints (all Write) plus Checkout Sessions. It is deleted afterwards.
- **RUNTIME** (`RUNTIME`): the production server's key. It needs only what the billing code uses: Customers, Checkout Sessions, Subscriptions, Customer portal and Refunds (Write), and Invoices, Invoice payments and Subscription schedules (Read).

Each entry carries a `label` (the name in the Stripe Dashboard), a `level`, a `why` sentence, an `endpoint` for the report and a `probe(stripe)` function.

## How a permission is probed
A probe sends a write that cannot succeed: an update of an id that does not exist (`cus_sparkscribepermprobe`), an expire of a made-up Checkout session, or a create missing a required field. `classify(err)` reads the answer:

| Stripe answer | result |
|---|---|
| no error | `ok` |
| 401 / `StripeAuthenticationError` | `auth` (the key itself is rejected) |
| 403 / "required permissions" | `missing` |
| 404, `resource_missing`, "No such ...", or a 400 about the request | `ok` (Stripe got past the permission check) |
| anything else | `error` |

`probe(stripe, list)` runs a whole list and returns rows with `label`, `result`, `evidence` and a cleaned `detail`.

## Excess permissions
The runtime key must not be able to change the catalogue or where events go. `EXCESS` (also exported as `NOT_FOR_RUNTIME`) lists Products, Prices, Coupons and Webhook Endpoints. `checkExcess(stripe)` sends always-invalid creates and updates of missing ids, then `classifyWrite(answers)` decides:
- any 403 and no successful create probe: `none`;
- a create that got past the permission check (a 400) with no 403: `excess`;
- anything else, or contradictory answers: `inconclusive`, which is treated as a failure, never a pass.

Read access to the catalogue is reported only for information (`classifyExcess`): other permissions the key needs can imply it, and reading changes nothing.

## Other helpers
- `isAuthError(err)` is true for a 401; `checkAuth(stripe)` makes one read-only call and returns `{ ok, expired, evidence }`.
- `looksLikeRuntimeKey(setupRows)` spots a setup key that behaves like the runtime key (all four catalogue labels missing, Checkout Sessions ok), meaning the two keys were swapped.
- `clean(s)` replaces any `sk_`, `rk_` or `pk_` key, including Stripe's masked echo, with `<key>` and caps the text at 200 characters.
- `report(rows)` and `reportExcess(rows)` format the rows for the terminal.

## Edge cases
- Coupon ids are free-form, so a lookup of a made-up id can answer before the permission check; coupons are probed with an invalid create instead.
- A rejected key (401) is never reported as "missing permissions".
