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
| Transactional email | `lib/sendEmail.ts` (AWS SES) | **Parallel impl — see D1.** |
| SMS / SendGrid | direct in `app/api/notify-owner`, `app/api/notifications/test` | **Parallel impl — see D1.** |
| Cart domain | `lib/cart-operations.ts` | Fixed type contract in round 1. |
| Legacy edge functions | `functions/api/*` | **Mock/stale — see D2.** |

## Done

1. **Round 1 — cart input contract** (`dd26b1d`): `addItemToCart` accepted an
   input type that required `quantity`, while its runtime already defaults it to 1.
   Modeled that as `CartItemInput`. Widening only; the single caller
   (`lib/CartContext.tsx`) is unaffected. Clears all 20 tsc errors.

## Pending decisions (need a product/owner call; not changed)

- **D1 — Email/SMS provider.** `CLAUDE.md` says Twilio + SendGrid, but
  transactional email goes through AWS SES (`lib/sendEmail.ts`), and
  `app/api/notify-owner/route.ts` calls SendGrid directly. Choosing one
  canonical provider changes which provider sends live owner alerts, so it
  needs a decision before consolidating. Proposed: route all sends through one
  `lib/notify/` module behind a provider interface, then delete the other path.
- **D2 — `functions/` directory.** Contains `functions/api/{checkout,webhook,
  notify-owner,geocode,ip-location,send-lost-pet-notifications}.ts`. These use
  hardcoded mock owner data and `console.log` stubs instead of the real
  Twilio/SendGrid calls. No app code calls them (client calls go to
  `app/api/*`). The git log shows they were excluded from the Next build
  (`6838921`). Deleting them is safe only if no Cloudflare Pages deployment
  serves them; confirm before removal.

## Not yet started (next rounds)

- Rate limiting is applied only in 3 auth routes; decide whether it should be
  a shared helper before adding more.
- `lib/articles.ts` (1,493 lines) and `lib/articles-batch-b.ts` are content
  modules; check for overlap before any restructuring.
- Enforce the decided rules mechanically (e.g. ESLint `no-restricted-imports`
  banning direct `firebase-admin` init outside `lib/firebaseAdmin.ts`) once
  D1/D2 are settled.
