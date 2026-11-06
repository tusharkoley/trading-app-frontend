# Portfolio Tracker UI

The checked-out application uses React 18, Vite and React Router. This module uses
the existing app shell, login modal, Bootstrap/SCSS theme, shared Table, Axios client
and TanStack Query provider. It adds no authentication system, runtime fixtures or
analytics charts.

Routes:

- `/portfolio`: owned portfolios and portfolio creation.
- `/portfolio/assets`: paginated holdings register with URL-based search and filters.
- `/portfolio/add`: common category-driven asset entry and opening records.
- `/portfolio/assets/:id`: asset information, transaction history and valuations.

The parent route requires the existing session. Private query keys are scoped to the
current session; private queries are cancelled/removed on logout or account changes
and are excluded from the existing public IndexedDB persistence allowlist. Forms
remount on session changes. Requests started for an earlier session cannot use a
new account's token. A matching 401 clears the existing session.

Category fields come from `metadata_schema.properties` and `metadata_schema.x-entry`.
The frontend never branches on category codes. Quantities and money stay as decimal
strings, with BigInt multiplication and half-even rounding for submitted amounts.
Cash balances use currency units with a recorded unit value of one. A zero starting
balance creates the asset without a zero-quantity ledger entry.

Asset creation uses the backend's atomic opening transaction and initial valuation
support. Recorded values are persisted manual records, not live market prices.
Transactions, corrections, reversals, valuations and archival require confirmation.
The backend is authoritative for ownership, category validation and available holdings.

Apply the backend portfolio migrations before using the UI (including migration 0005).
Use the existing backend environment setup. For local development, the configured
CORS origin must match the Vite URL exactly. `VITE_SERVER_URL` can override the
existing API base URL. Production hosting/routing remains the existing Vercel SPA
configuration; no separate deployment or hosting provider is introduced.

Checks from the frontend root:

```sh
npm run build
node --test src/idleSession.test.js src/pages/Portfolio/format.test.js
```

Backend tests and API contract live in `backend/portfolio/`. Browser verification
uses temporary local Django data and a fresh headless Chrome profile; no test
accounts or demo assets are part of production UI flows.
