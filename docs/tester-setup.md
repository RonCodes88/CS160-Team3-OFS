# Peer-test setup: catalog → payment → delivery

Use a dedicated test Supabase database, Docker Desktop, Git, internet access, and the [Stripe CLI](https://docs.stripe.com/stripe-cli). No host Node installation is needed for the hosted-database Docker path below. Keep credentials in `.env.local`, never in Git or screenshots.

## 1. Get the source and credentials

```sh
git clone https://github.com/RonCodes88/CS160-Team3-OFS.git
cd CS160-Team3-OFS
cp .env.example .env.local
```

PowerShell: use `Copy-Item .env.example .env.local`. Do not overwrite an existing configured file. The team can securely supply a completed test env file instead.

| Variable | Where to get it / what it means |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project settings, API URL (`https://...supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | That project's API publishable key (`sb_publishable_...`). |
| `SUPABASE_SECRET_KEY` | Same project's server secret (`sb_secret_...`), never a browser variable. |
| `OFS_DATABASE_URL` | Supabase **Connect → PostgreSQL connection string**. Use the session pooler if direct IPv6 is unavailable. Replace the database password and percent-encode reserved characters. This is not the API URL/key. |
| `STRIPE_SECRET_KEY` / `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Matching `sk_test_...` / `pk_test_...` keys from one Stripe sandbox/test environment. Test card numbers do not replace these keys. |
| `STRIPE_WEBHOOK_SECRET` | The local listener's `whsec_...` from step 3, not a hosted endpoint's secret. |
| `MAPBOX_ACCESS_TOKEN` | Backend geocoding/routing token; OFS accepts `pk.` or `sk.`. Do not apply browser URL restrictions to this token. |
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` | Public `pk.` token for browser maps. If URL-restricted, allow `http://localhost:3000`. Never put an `sk.` token here. |

The two database URLs and both Supabase keys must belong to the same project. The server secret has privileged access: share only dedicated test credentials with trusted testers. Keep the template's store coordinates/radius for the supplied San Jose address. Leave email disabled unless separately configuring Resend.

**Mapbox clarification:** for a local demo, the default public token may be used in both Mapbox fields if the required APIs are available. Separate tokens are preferable when available. Trial accounts can be limited to one token until a payment method is added; don't assume a custom secret token is required by OFS. Mapbox access/quotas remain account-dependent. An already saved address or visible map does not prove routing works. [Mapbox token management](https://docs.mapbox.com/accounts/guides/tokens/).

## 2. Create demo data explicitly

If using a team-provided populated database, confirm the supplied logins instead of assuming the demo password. For a fresh dedicated test database:

```sh
docker compose build migrate
docker compose run --rm -e OFS_DEMO_SEED_CONFIRM=test-database migrate node scripts/db-migrate.mjs --seed-demo
```

This first applies pending migrations (including backend SQL permissions), then inserts missing seed records. It does not reset the database, restore purchased stock, overwrite changed passwords/roles, reactivate retired products, or reset a robot already in use. Repeating it may skip an unchanged seed via Supabase's seed history. It is not a repair/reset command. Normal startup never seeds automatically.

New fixtures include 20 products (including out-of-stock/retired examples), seven categories, a saved customer address, and an AVAILABLE robot. Demo logins all use **`ChangeMe123!`**:

| Role | Email |
|---|---|
| Customer | `customer.test@ofs.local` |
| Employee | `employee.test@ofs.local` |
| Manager | `manager.test@ofs.local` |
| Vehicle / simulator | `vehicle.test@ofs.local` |

These are public demo credentials, never for production. Existing accounts with matching emails are preserved, so their changed passwords may differ. No privileged account is created through customer registration.

## 3. Terminal 1: start Stripe forwarding

```sh
stripe login
stripe listen --events payment_intent.amount_capturable_updated,payment_intent.succeeded,payment_intent.payment_failed,payment_intent.canceled --forward-to http://localhost:3000/api/webhooks/stripe
```

Select the same sandbox/test environment as the app keys. Copy the listener's signing secret into `STRIPE_WEBHOOK_SECRET` in `.env.local`. Keep this terminal open. If port 3000 changes, update forwarding and Mapbox URL restrictions too. [Stripe local webhook guide](https://docs.stripe.com/webhooks).

## 4. Terminal 2: start the full demo

```sh
docker compose -f compose.yaml -f compose.demo.yaml up --build
```

Open **http://localhost:3000**. This opt-in override starts delivery/recovery and the robot inside the website, uses the seeded vehicle login, waits **one minute** before dispatching a non-full trip, and checks every five seconds. The normal business-rule defaults remain 20 minutes and once-per-minute checks. Run only ONE demo app instance per database; do not also enable the separate `workers` profile.

For a different vehicle account, edit the override's vehicle settings locally. For ordinary operation, use `docker compose up --build` and configure the `OFS_IN_APP_*`/vehicle fields in `.env.local` yourself. The vehicle must be ACTIVE with an AVAILABLE vehicle record. If the demo login has changed, the override's public password will not work.

After changing `.env.local`, rerun the same `up` command to recreate containers. Restart alone does not refresh container environment variables. For logs in another terminal:

```sh
docker compose -f compose.yaml -f compose.demo.yaml logs -f web migrate
```

## Verify the fixes

Record the tested commit, date, and outcomes; send results back to Group 3.

1. **Fresh database:** setup finishes, the footer reports database/PostGIS connectivity, products appear, and all four demo roles can authenticate. No manual SQL grants should be necessary.
2. **Seed preservation:** in a disposable test database, change a stock count, rerun setup, and confirm the count stays changed. Do not reset a shared demo database.
3. **Payment failure:** as the customer, add an in-stock item and select the seeded Home address. Use Stripe's decline card `4000 0000 0000 0002`; expect an error with no new order.
4. **Payment success:** use `4242 4242 4242 4242`, future expiry, and any three-digit CVC. Expect one order, the correct total, and an empty active cart. [Stripe test cards](https://docs.stripe.com/testing).
5. **Webhook:** confirm the listener receives the app payment's events and reports HTTP 200. A completed browser payment alone does not prove webhook forwarding worked. Do not use an unrelated synthetic event as proof of order creation.
6. **Delivery:** leave the app/listener running, open tracking, and wait for batching/routing and simulator progress through delivery. Check route/robot display and terminal logs. Mapbox requests must actually succeed; a static map is not proof of route generation.
7. **Previously fixed UI:** staff navigation hides Cart/Track, direct staff cart access explains the restriction, and the footer shows Log out when signed in.

External credentials and peer verification are still required. Passing unit tests does not establish a real Stripe/Mapbox round trip.

## Troubleshooting

| Symptom | Action |
|---|---|
| Migration connection fails | Inspect `docker compose logs migrate`; verify `OFS_DATABASE_URL`, encoded password, and project match. No database reset needed. |
| `permission denied` on categories/products/users | Apply the new migrations using the migration service; RLS bypass alone does not grant table privileges. Never disable RLS or grant public clients backend privileges. |
| Empty catalog / unknown demo login | Run step 2 against the same test database the app uses. Check for preserved existing accounts with different passwords. |
| Stripe authentication or missing intent | Check both keys and CLI use the same sandbox. |
| Webhook 400 / signature error | Copy the current listener's signing secret and recreate the app. |
| Mapbox 401/403 or route failure | Check token/API access, account limits, browser allowed URL, and absence of browser-only restrictions on the backend token. |
| Order remains paid | Verify demo mode, worker logs, elapsed wait, and an available robot. Repeated route errors indicate a Mapbox/configuration problem. |
| Simulator cannot log in | Confirm seeded vehicle credentials and ACTIVE account; override values take precedence over `.env.local`. |

## Stop

Press Ctrl+C in both terminals, then:

```sh
docker compose -f compose.yaml -f compose.demo.yaml down
```

This stops the app, not a hosted Supabase project, and does not delete database records.

## Optional local Supabase

For local-only data, install Node 24, run `npm ci` and `npx supabase start` on the host with Docker running. A fresh local stack applies migrations and seed. Get local credentials from `npx supabase status`.

For Docker Desktop use `NEXT_PUBLIC_SUPABASE_URL=http://host.docker.internal:54321` and `OFS_DATABASE_URL=postgresql://postgres:postgres@host.docker.internal:54322/postgres?sslmode=disable`, with the local API keys. On Linux Engine, add a host-gateway mapping for `host.docker.internal`. Do not confuse container localhost with host localhost. Continue at step 3.

Database tests must use the separate local test database configuration in [testing.md](testing.md), never the shared hosted demo project.
