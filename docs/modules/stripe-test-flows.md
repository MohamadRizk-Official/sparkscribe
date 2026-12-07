# Stripe test-mode flows (`scripts/stripe-test-flows.mjs`)

Drives real Stripe **TEST-mode** subscription events for one disposable SparkScribe test account, so the deployed webhook,
the database and the Account page can be checked end to end without waiting a month. Each step makes Stripe send its normal
signed webhooks to the endpoint configured in the Stripe dashboard ([../api/stripe-webhook.md](../api/stripe-webhook.md)).
It needs live Stripe access, so no test runs it.

> **Out of date:** the script still uses the old two-plan names (`plus`, `pro`, `STRIPE_PLUS_PRICE_ID`,
> `STRIPE_PRO_PRICE_ID`). The product now has four tiers with one price variable per paid plan (see
> [billing-check.md](billing-check.md)). See item 10 in [../FOUND-ISSUES.md](../FOUND-ISSUES.md).

```
node scripts/stripe-test-flows.mjs --customer cus_… <step>
```

## Safety rules (enforced before anything happens)
- Only a `sk_test_…` key is accepted; a live or restricted key stops the script.
- `--customer cus_…` is required and must look like a customer id.
- The customer must carry `metadata.supabase_user_id` (a UUID), which only customers SparkScribe created have; anything else
  is refused as "Not a SparkScribe customer".
- A deleted customer is refused. The key is read from the environment or `.env.local` and is never printed.

## Steps
| step | what it does | webhook events it provokes |
|---|---|---|
| `show` | lists the customer's subscriptions: id, status, plan, period end, cancel-at-period-end | none |
| `subscribe <plan>` | attaches the test card token `pm_card_visa` and creates a paid subscription (like a finished Checkout) | subscription created, invoice paid |
| `decline <plan>` | same, with the declining card `pm_card_chargeCustomerFail`; the first payment fails, so no access | payment failed |
| `upgrade` / `downgrade` | switches the active subscription to the higher or lower price, prorated and invoiced at once | subscription updated, invoice |
| `renew` | starts a new billing period now (an immediate renewal invoice paid with the saved card; unused time is credited) | subscription updated, invoice paid |
| `fail-renew` | makes the saved card the declining one, then renews | invoice payment failed; subscription `past_due` |
| `fix-card` | attaches a working card and pays every open invoice of the subscription | invoice paid; subscription active again |
| `cancel-end` / `resume` | sets or clears cancel-at-period-end | subscription updated |
| `cancel-now` | cancels immediately | subscription deleted |

Steps that act on "the active subscription" pick the first one whose status is `active`, `trialing` or `past_due`, and stop
with "No active subscription." otherwise. Every step ends by printing the `show` listing so the result can be read right away.
