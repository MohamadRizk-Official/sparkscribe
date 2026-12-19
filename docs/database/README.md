# Database guides

Walk-throughs of how the database functions and tables behave, written from the SQL in `supabase/migrations/`. The
one-line summary of every migration is in [../DATABASE-MIGRATIONS.md](../DATABASE-MIGRATIONS.md); these pages go
into the logic of the larger ones.

| guide | migration |
|---|---|
| [ai-usage-limits.md](ai-usage-limits.md) | `20261012100000_ai_usage_limits` |
| [ai-limits-by-plan.md](ai-limits-by-plan.md) | `20261012100000_ai_usage_limits` and `20261016100000_four_tier` (the seeded limits per plan) |
| [account-deletion.md](account-deletion.md) | `20261012110000_account_deletion` |
| [billing-usage-and-quota.md](billing-usage-and-quota.md) | `20261011000000_phase6_billing` (usage, billable seconds, entitlement, quota) |
| [billing-webhook-functions.md](billing-webhook-functions.md) | `20261011000000_phase6_billing` and `20261011010000_phase6_billing_hardening` (the `billing_*` write functions) |
| [four-tier-plans.md](four-tier-plans.md) | `20261016100000_four_tier` (plan catalogue, tiers, features, AI limits) |
| [across-items.md](across-items.md) | `20261016100000_four_tier` (saved Thunder history, `across_save`) |
| [flash-intro-offer.md](flash-intro-offer.md) | `20261017100000_flash_intro` |
| [launch-integrity.md](launch-integrity.md) | `20261015100000_launch_integrity` |
| [library-search.md](library-search.md) | `20261015100000_launch_integrity` (latest `search_library`) |
| [search-library-versions.md](search-library-versions.md) | the five versions of `search_library`, from `20261009000000_phase4_library` to `20261015100000_launch_integrity` |
| [library-listing.md](library-listing.md) | `20261009010000_phase4_library_fixes` (`library_list`, `library_stats`) |
| [yearly-allowance-windows.md](yearly-allowance-windows.md) | `20261017300000_yearly_billing` |
| [saved-results-artifacts.md](saved-results-artifacts.md) | `20261010010000_phase5_artifacts` and `20261027110000_study_map_kind` |
| [accounts-and-recordings.md](accounts-and-recordings.md) | `20261007200000_phase1_accounts` |
| [insights-and-questions.md](insights-and-questions.md) | `20261008000000_phase3_insights` and `20261008120000_phase3_notes` |
| [courses-and-folders.md](courses-and-folders.md) | `20261009000000_phase4_library` (folders) and `20261017200000_course_exams` |
| [unlimited-accounts.md](unlimited-accounts.md) | `20261027100000_unlimited_accounts` |
