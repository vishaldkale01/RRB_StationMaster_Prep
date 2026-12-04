# Error Analysis & Remediation Plan: Foundation Diagnostic (Days 1–3)

**Date:** 2026-12-02 | **Source:** [0003-diagnose-foundation-days-1-3.md](./0003-diagnose-foundation-days-1-3.md) | **Status:** `in-remediation`

## Diagnostic Summary
- **Overall:** `8/24` (`33%`), avg `6.94 s`, `6/24` over topic benchmark → `< 50%` core gap (`Immediate Proficiency: NOT MET`).
- **Learner-tagged error distribution:** `14 × Rule gap`, `1 × Calculation slip`, `1 × Time collapse`.
- **Behavioral signal:** Several items (`√576` in `2.29 s`, `14.28% of 350` in `2.44 s`, `87 prime` in `3.50 s`, `18²` in `3.60 s`, `16²` in `4.17 s`, `14×7` in `4.36 s`, `16×9` in `4.09 s`) were answered rapidly via guess/recall rather than applying a 4–6 second recovery rule.

## Cross-Session Recurring Patterns (28 Oct + 10 Nov + 02 Dec)

| Strand | Total Misses | Recurrence Status | Root Breakdown & Escalation |
|:---|:---:|:---|:---|
| **Tables 12–20** | 11 (4 + 1 + 6) | **3+ occurrences** | `0/6` on diagnostic (avg `7.1 s` vs `5 s`). Missing `10n + kn` / `20n - kn` recovery pivot → **Re-teach via `teach` before drilling**. |
| **Squares 16–25 & Roots** | 6 (2 + 0 + 4) | **3+ occurrences** | `0/4` on diagnostic (`16²→236`, `18²→314`, `19²→371`, `√576→26`): units digit right, tens digit guessed; `√576` confused `24` vs `26` without `25²=625` midpoint → **Re-teach via `teach` before drilling**. |
| **Number Rules (Co-Prime & Prime)** | 3 (0 + 1 + 2) | **3+ occurrences** | `15 & 28` co-prime missed identically to `8 & 9` on 10 Nov; `87` (`8+7=15`) picked as prime → **Re-teach Co-Prime (`HCF=1`) + Divisibility rules (`3, 7`)**. |
| **Fraction ↔ % & Cancellation** | 5 (2 + 1 + 2) | **2+ occurrences** | Missed `1/16 = 6.25%` (half of `1/8`), `14.28% (1/7) of 350 = 50`, `38×50 = 1900`, `(21×16)÷7 = 48` → **Targeted repair micro-drill**. |

## 1-Line Prevention Rules
1. **Tables 12–19:** Never guess a table fact—split at `10n + kn` (`12–15`), double `8n` (`16`), or subtract from `20n - kn` (`17–19`).
2. **Squares 16–25 & Roots:** Compute `(20 ± k)² = 400 ± 40k + k²` and test `25² = 625` whenever two roots share a last digit (`4` vs `6` for `...6`).
3. **Co-Prime & Prime Check:** Co-prime means `HCF(a, b) = 1` (neither needs to be prime); before calling an odd number prime, check `÷3` (digit sum) and `÷7`.
4. **Halving & Cancellation:** For `×50`, halve first then append `00`; for `1/16`, halve `12.5% → 6.25%`; cancel denominator before multiplying.

## ZPD Routing (Non-Blocking Gates)
- **Blocked downstream:** Rapid LCM/HCF & speed-sensitive Maths/DI sets stay gated until Foundation repair clears (`≥ 80%` within topic benchmarks).
- **Parallel remediation + independent advance:**
  1. Re-teach foundation invariants (`lessons/0002-teach-foundation-recovery.html`) + reference (`reference/foundation-recovery.html`).
  2. Repair timed micro-drill (`lessons/0003-drill-foundation-repair.html`).
  3. Parallel independent Day 4 Part 1 (`lessons/0004-teach-divisibility-rules.html` + `reference/divisibility-rules.html`) — uses digit sums & last digits without 12–20 tables and directly fixes prime-checking errors.
