# The four-tier plan catalogue in the database

Read from `supabase/migrations/20261016100000_four_tier.sql` (stage 1 of 2). Rollback:
`supabase/proposed/rollback/20261016100000_four_tier.down.sql`. What each tier unlocks in the app is in
[../modules/entitlements.md](../modules/entitlements.md); the price display rules are in
[../modules/billing-display.md](../modules/billing-display.md).

## New columns on `billing_plans`
| column | meaning |
|---|---|
| `tier` | the plan's place in the lineup, 0 (Free) to 3 (Thunder); unique; `null` marks a retired plan (Plus, Pro) |
| `features` | premium capabilities, any of `focused_review`, `followup_practice`, `across_ask`, `across_guide` |
| `intro_price_cents`, `intro_months` | an introductory price for the first period(s); both set or both null; the intro price must be below the normal price and the plan must be billed on an interval (Flash: $1 for one month). **Display only**: what Checkout charges is decided by the server and Stripe |

The core app (transcription, Summary, Notes, Ask on one recording, flashcards, quizzes, study guides, Create tools,
exports) is on every plan and has no `features` entry.

## The seeded plans
| plan | tier | allowance | monthly price | features | AI actions per hour | AI budget per period |
|---|---|---|---|---|---|---|
| `free` | 0 | 30 min (changed from before) | – | none | 20 | $0.15 |
| `flash` | 1 | 3 h | $5.99 (intro $1 for 1 month) | none | 60 | $0.75 |
| `bolt` | 2 | 9 h | $9.99 | focused review, follow-up practice | 120 | $1.50 |
| `thunder` | 3 | 20 h | $14.99 | all four | 240 | $3.00 |

The three new plans were inserted with `active = false`: nothing changed for any build until stage 2
(`supabase/proposed/20261016110000_four_tier_cutover.sql`, never applied from here) switches which plans are public.
Plus and Pro stay as rows for history but are outside the lineup. The AI limits come from the `ai_plan_limits` rows
described in [ai-usage-limits.md](ai-usage-limits.md); a plan with no row gets the Free limits.

## A higher tier never loses a capability
A deferred constraint trigger on `billing_plans` (`private.billing_plans_check_tiers`) raises `a higher plan must
include every capability of the lower plans` (error code `23514`) at the end of any transaction in which some
higher-tier plan lacks a feature of a lower-tier one. It is deferred so a transaction can edit several plans at once.

## `billing_status()` now also returns the plan's place
Same function as in [billing-usage-and-quota.md](billing-usage-and-quota.md), with two fields added: `tier` and
`features` (an empty list when the plan has none).
