# Architecture governance — progress log

Branch: `jg_arch_governance` (off `main`). Reviewable in isolation; nothing here
is deployed. Baseline measured before any change:

- `npx tsc --noEmit`: 20 errors (all in `lib/cart-operations.test.ts`) → **0 after round 1**
- `npm run lint`: 0 errors, 10 warnings (all `<img>` / custom-font advisories)
- `npx vitest run`: 93 tests passing, before and after

## Architecture map (as surveyed)

| Concern | Canonical location | Status |
|---|---|---|
| Firebase Admin SDK | `lib/firebaseAdmin.ts` (`adminDb`, `adminAuth`) | Consistent — all routes import it. |
| Bearer-token auth | `lib/apiAuth.ts` | Consistent. |
| Observability wrapping | `withObservability` | All 45 `app/api` routes use it. |
| Stripe pricing | `lib/stripePricing.ts` | Single source. |
| Transactional email | `lib/sendEmail.ts` (AWS SES) | Single path — all sends migrated in round 2. |
| SMS | `lib/sms.ts` (AWS SNS, one shared client) | Single transport — migrated in round 3. Phone normalization stays in each caller. |
| Cart domain | `lib/cart-operations.ts` | Fixed type contract in round 1. |
| Legacy edge functions | `functions/api/*` | **Mock/stale — see D2.** |

## Done

1. **Round 1 — cart input contract** (`dd26b1d`): `addItemToCart` accepted an
   input type that required `quantity`, while its runtime already defaults it to 1.
   Modeled that as `CartItemInput`. Widening only; the single caller
   (`lib/CartContext.tsx`) is unaffected. Clears all 20 tsc errors.
2. **Round 2 — email provider consolidated on AWS SES.** Owner decision: SES
   (pay-per-email) replaced SendGrid (subscription did not fit). Migrated the
   two remaining direct sends:
   - `app/api/trigger-lost-pet-notifications`: SendGrid HTTP call → `sendEmail`.
     Keeps an explicit AWS-credential check before sending, because `sendEmail`
     silently skips when credentials are absent and the route would otherwise
     mark pets as notified without sending.
   - `app/api/notifications/test`: inline SES client → `sendEmail` (SNS kept for SMS).
   - `app/api/test/send-email`: diagnostics and hint now refer to SES.
   - `CLAUDE.md`: stack, notification flow, and env var docs updated (SNS + SES).
   - Note: `NOTIFICATION_SYSTEM.md` still has old Twilio/SendGrid option sections.
3. **Round 3 — SMS transport consolidated.** `lib/sms.ts` owns the single SNS
   client and publish call (`lib/sms.test.ts` covers it). `notify-owner` and
   `notifications/test` now use it. Each caller keeps its own E.164
   normalization: the two normalizers differ for non-US numbers, so unifying
   them would change live alert behavior and needs a product decision.
4. **Round 4 — rate limiter consolidated.** `lib/rateLimit.ts` owns the single
   Upstash Redis client and `createRateLimiter(limit, window)`. The three auth
   routes (`verify-email`, `send-verification-email`, `change-password`) use it.
   Limits, windows, and identifiers are unchanged. The Redis client is still
   created at module load, so startup behavior is the same.

## Pending decisions (need a product/owner call; not changed)

- **D2 — `functions/` directory.** Contains `functions/api/{checkout,webhook,
  notify-owner,geocode,ip-location,send-lost-pet-notifications}.ts`. These use
  hardcoded mock owner data and `console.log` stubs instead of the real
  SNS/SES calls (their comments still mention Twilio/SendGrid). No app code calls them (client calls go to
  `app/api/*`). The git log shows they were excluded from the Next build
  (`6838921`). Deleting them is safe only if no Cloudflare Pages deployment
  serves them; confirm before removal.

## Not yet started (next rounds)

- `lib/articles.ts` (1,493 lines) and `lib/articles-batch-b.ts` are content
  modules; check for overlap before any restructuring.
- Enforce the decided rules mechanically (e.g. ESLint `no-restricted-imports`
  banning direct `firebase-admin` init outside `lib/firebaseAdmin.ts`) once
  D1/D2 are settled.
