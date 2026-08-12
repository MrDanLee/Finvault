# FinVault demo plan

This document defines the visual evidence to capture from the real FinVault
application. It is a capture plan, not a claim that the assets already exist.
No synthetic screenshots or production data should be used.

Deployment and pipeline captures are specified in the
[Screenshot Capture Guide](../portfolio/SCREENSHOT_CAPTURE_GUIDE.md). This
document only adds the product views and the two recommended demo narratives.

## Screen audit

| Priority | Screen or flow | What it demonstrates | Demo data required | Sensitive-data risk | README | Video |
| --- | --- | --- | --- | --- | --- | --- |
| Very high | Dashboard (`/dashboard`) | Financial summary, six-month trend, recent transactions, budget progress and onboarding state | Yes: accounts, recent transactions and budgets | Medium: balances and descriptions must be synthetic | Primary capture | Yes |
| Very high | Create transaction (`/transactions`) | A complete financial write flow, validation, optimistic UI and account-balance effects | Yes: synthetic accounts and categories | Medium: descriptions and amounts must be synthetic | Secondary capture | Yes |
| Very high | Analytics (`/stats`) | Twelve-month trend plus category donut and bar charts | Yes: varied transactions across categories and months | Medium: all financial values must be synthetic | Secondary capture | Yes |
| Very high | Realtime update and notifications | Cross-tab `data:invalidate`, unread state, notification center and toast delivery | Yes: two authenticated tabs and a deterministic event | Medium: notification text must be synthetic | Secondary capture | Yes |
| High | Budgets (`/budgets`) | Category limits, consumed/remaining state and exceeded-state visualization | Yes: at least three budgets at different utilization levels | Medium | Optional | Yes |
| High | Goals (`/goals`) | Savings targets, progress and contribution flow | Yes: active and nearly completed goals | Medium | Optional | Yes |
| High | Accounts (`/accounts`) | Multi-account model and account creation | Yes: checking, savings and cash examples | Medium | Optional | Briefly |
| High | Landing (`/`) | Product positioning and visual identity without authentication | No | Low | Optional hero alternative | Opening only |
| High | Dark mode | A real UI preference applied to data-rich screens | Same data as the selected screen | Low after data sanitization | Optional variant | Closing moment |
| High | Onboarding checklist (`/dashboard`) | Guided first-use progression across account, transaction and budget setup | A purpose-built incomplete demo user | Low | No | Optional separate take |
| Medium | Alerts (`/alerts`) | Configurable thresholds, channels and enable/disable state | Yes: synthetic rules | Medium | No | Optional |
| Medium | Command palette | Keyboard navigation across product areas | Authenticated session | Low | No | Optional detail |
| Medium | Login and registration (`/login`, `/register`) | Complete authentication entry points | No real credentials; use a prepared demo account | High if credentials or browser autofill appear | No | Transition only |
| Medium | Pricing (`/pricing`) | Plan comparison inside the authenticated product | Authenticated user | Low | No | Optional |
| Medium | Billing (`/billing`) | Subscription and payment-method UI when Stripe is configured | Controlled test-mode Stripe state | High: never show real card or customer data | No | Exclude from core demo |
| Low | Profile (`/profile`) | Account preferences and personal settings | Synthetic identity | High: email and personal data | No | No |
| Low | OAuth callback and offline routes | Supporting application states rather than portfolio-defining product views | No | Low | No | No |

Dark mode is treated as a presentation variant, not as a separate product
capability. The route named `stats` is the application's analytics view.

## Demo A — recruiter review

Target duration: **40–45 seconds**. Record only the product; do not show source
code, terminals or GitHub.

| Time | Action | Evidence shown |
| --- | --- | --- |
| 0–4 s | Open the real landing page and use the primary call to action | Product identity and visual quality |
| 4–10 s | Enter an already authenticated dashboard with synthetic data | Summary cards, charts, recent activity and budgets |
| 10–20 s | Create a synthetic expense from the transactions view | End-to-end write interaction and responsive UI |
| 20–27 s | Switch to a second dashboard tab and show the updated balance/activity without reloading | Real Socket.IO invalidation across sessions |
| 27–34 s | Open analytics, then one populated budget or goal | Depth beyond a CRUD list |
| 34–41 s | Trigger a deterministic synthetic notification and open the notification center | Realtime delivery and unread-state handling |
| 41–45 s | Return to the dashboard and enable dark mode | Finished product presentation |

If the notification trigger cannot be made deterministic with the authorized
demo dataset, omit that beat rather than staging the effect. The cross-tab
dashboard update is independently supported by the transaction invalidation
events.

## Demo B — engineering review

Target duration: **70–85 seconds**. Use the verified deployment evidence for
commit `42ed13e8d0f5037787ce8a3521b9443fbb230f44`.

| Time | Action | Evidence shown |
| --- | --- | --- |
| 0–8 s | Show the commit and its full SHA | Canonical artifact identity |
| 8–20 s | Open the successful GitHub Actions run and its job graph | CI-gated promotion path |
| 20–32 s | Show the API and web image build steps, both tagged with the same SHA | Build once; two immutable artifacts |
| 32–48 s | Show staging deployment, smoke checks and Playwright completion | Staging gate before production |
| 48–59 s | Show the production deployment job consuming the same SHA | Same-artifact promotion without rebuild |
| 59–70 s | Open the safe `/version` response for staging and production | Runtime identity matches the deployed commit |
| 70–85 s | Finish on the running production dashboard | Delivery evidence connected to the product |

Crop host addresses, actor email addresses and unrelated logs. Never reveal
environment values, SSH material, registry credentials, tokens or cookies.

## Product screenshot plan

Use the shared capture and redaction rules in the
[Screenshot Capture Guide](../portfolio/SCREENSHOT_CAPTURE_GUIDE.md). Capture
the following at a desktop viewport of **1440 × 900**, at 100% browser zoom,
with the browser chrome cropped unless the URL itself is evidence.

| Expected file | Route/state | Required demo data | Claim supported | Crop and redaction |
| --- | --- | --- | --- | --- |
| `screenshots/01-dashboard.png` | `/dashboard`, light mode | Three accounts, 12 months of transactions, recent activity and three budgets | Product overview and information hierarchy | Keep navigation and main content; redact any non-synthetic name or amount |
| `screenshots/02-transactions.png` | `/transactions`, populated and filtered | At least 20 varied synthetic transactions | Transaction workflow and dense-data usability | Keep filters, table/list and action; exclude browser autofill |
| `screenshots/03-analytics.png` | `/stats` | Income and expenses across 12 months and several categories | Time-series and category analysis | Keep all three chart regions and legends |
| `screenshots/04-budgets.png` | `/budgets` | Healthy, near-limit and exceeded examples | Budget-state communication | Keep progress states; redact unexpected notification overlays |
| `screenshots/05-goals.png` | `/goals` | Active and near-complete savings goals | Goal tracking and contributions | Keep progress and contribution controls |
| `screenshots/06-realtime.png` | Dashboard plus open notification center after a synthetic event | Deterministic notification and unread count | Realtime delivery in the product | Capture one coherent window; do not composite or edit the screenshot |
| `screenshots/07-dashboard-dark.png` | `/dashboard`, dark mode | Same dataset as `01-dashboard.png` | Theme quality on a data-rich view | Match the framing of the light-mode capture |

The future README should use one primary recruiter recording plus no more than
three secondary captures: dashboard, analytics and realtime. Landing, budgets,
goals and dark mode remain supporting evidence in this document.

## Recording assets

Expected manual outputs:

- `recordings/recruiter-demo.mp4` — 1080p, 30 fps, 40–45 seconds, product only.
- `recordings/recruiter-demo.gif` — optimized silent excerpt for the README;
  keep the MP4 as the clearer source.
- `recordings/engineering-demo.mp4` — 1080p, 30 fps, 70–85 seconds.

Record from the real application. Cuts may remove waiting time, but must not
reorder events or imply a result that did not occur.

## Portfolio dataset

The portfolio fixture is separate from the general Prisma seed and is denied by
default. It reconciles one dedicated demo identity and never deletes records by
a global predicate.

### Data model constraints

- Accounts, transactions, budgets, goals and notifications belong to one user
  and are cascade-protected by their Prisma relationships.
- Transactions must reference an account owned by the same demo user; their
  category is optional because the two legs of a transfer have no category.
- Categories are user-owned in this fixture. This permits a scoped reset without
  altering the shared default categories.
- Budgets reference a category and calculate current-period spend dynamically;
  current-month transactions therefore determine the visual percentages.
- Goals store target/current cents and completion independently of accounts.
- Notifications are persisted for the demo user and Socket.IO delivers new
  notifications and data invalidations to that user's room.

### Safety requirements

All of the following variables must be supplied at execution time:

- `ALLOW_PORTFOLIO_SEED=true`
- `PORTFOLIO_SEED_ENVIRONMENT=local-demo|staging`
- `PORTFOLIO_DEMO_EMAIL`
- `PORTFOLIO_DEMO_PASSWORD` (minimum 12 characters; never commit it)
- `NODE_ENV` (must not be `production`)
- `DATABASE_URL`
- `API_URL`
- `WEB_URL`

For `local-demo`, database, API and web hosts must resolve to `localhost` or
`127.0.0.1`. For `staging`, the public hosts must be the canonical staging
domains and PostgreSQL must be reached through the internal Compose hostname
`postgres`. Production domains, `NODE_ENV=production`, unknown hosts and a
missing allow flag abort before any user lookup or write.

The fixture additionally refuses to reset an identity already linked to OAuth,
Stripe customer data, payments, payment methods or subscriptions.

### Seed or reset

Provide the email and password from the operator's secure environment, then run:

```bash
npm run db:seed:portfolio --workspace=@finvault/api
```

Running the same command again is the reset procedure. Stable identifiers and a
user-scoped transaction replace the demo-owned dataset; counts and logical
records remain identical. Never run the general `db:seed` command for portfolio
capture and never place demo credentials in shell history, Git or screenshots.

The fixture creates:

- three accounts: checking, savings and a supported investment account;
- nine user-owned categories;
- 112 transactions across the current month and previous 11 months;
- recurring salary, housing, groceries, transport, subscriptions and leisure;
- a travel month, an equipment/education month, investment returns and monthly
  checking-to-savings transfers;
- four budgets rendered at approximately 45%, 70%, 90% and 111%;
- three goals rendered at 68%, 42% and 86%;
- three notifications with read/unread and priority variation.

### Realtime capture

1. Sign into the demo identity in two tabs.
2. Keep the dashboard open in tab B.
3. In tab A, create a legitimate transaction through `/transactions`.
4. Tab B receives the real `data:invalidate` event and refreshes accounts and
   transaction-derived dashboard data without a page reload.
5. To demonstrate a real notification, create a small expense in the
   `Subscriptions` category. Its seeded budget is already above its limit, so
   the existing domain subscriber emits `budget.exceeded`, persists the alert
   and sends `notification:new` through Socket.IO.
6. Rerun the fixture after capture to restore its deterministic baseline.

Do not edit the screenshot or trigger events directly over Socket.IO; the
recorded event must originate from the normal transaction API.

## Proposed README block

This block is a design for the later README phase; it is not yet added to the
repository root README.

```markdown
## See FinVault in action

![FinVault recruiter demo](docs/demo/recordings/recruiter-demo.gif)

| Dashboard | Analytics | Realtime |
| --- | --- | --- |
| ![Financial dashboard](docs/demo/screenshots/01-dashboard.png) | ![Financial analytics](docs/demo/screenshots/03-analytics.png) | ![Realtime notification](docs/demo/screenshots/06-realtime.png) |

Explore the [guided product demo](docs/demo/README.md) or inspect the
[verified deployment evidence](docs/portfolio/PRODUCTION_DEPLOYMENT_EVIDENCE.md).
```

## Capture readiness

The fixture is implemented and locally testable, but it has not been executed
against staging. Asset production remains blocked on explicit authorization to
run it remotely and on manual screen recording. Until real captures exist, the
README must not display placeholders or synthetic mockups.
