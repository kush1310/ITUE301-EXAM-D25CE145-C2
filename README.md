# SwiftParcel Courier Booking & Tracking System

ITUE301: Advanced Web Development Frameworks — Set A Implementation.
Full-stack courier booking, hub caching, event-driven notifications, Code 128 waybills, public milestone tracking, and role-based dispatch platform built with **React (Vite) + Tailwind CSS v4**, **Express.js**, and **MongoDB with Mongoose**.

---

## Project Structure

```text
.
├── .env.example
├── README.md
├── docs/
│   └── screenshots/
├── backend/
│   ├── .env.example
│   ├── app.js
│   ├── server.js
│   ├── seed.js
│   ├── config/db.js
│   ├── controllers/
│   ├── events/parcelEvents.js
│   ├── listeners/notificationListener.js
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── tests/api.test.js
│   └── utils/
└── frontend/
    ├── .env.example
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── components/
        ├── context/AuthContext.jsx
        ├── pages/
        └── utils/apiConfig.js
```

---

## MongoDB Setup Steps

1. Start a local MongoDB instance on `127.0.0.1:27017` (or provision a MongoDB Atlas cluster).
2. Configure `MONGO_URI` and seed passwords in `backend/.env` (see `backend/.env.example`; never commit real `.env` files):
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel
   JWT_SECRET=replace_with_a_strong_64_character_random_secret_key
   FRONTEND_URL=http://localhost:5173
   SEED_AGENT_PASSWORD=replace_with_local_seed_agent_password
   SEED_CUSTOMER_PASSWORD=replace_with_local_seed_customer_password
   SEED_ADMIN_PASSWORD=replace_with_local_seed_admin_password
   ```
3. Seed initial hubs (4 hubs, including 1 non-operational hub) and baseline role accounts:
   ```bash
   cd backend
   npm install
   node seed.js
   ```
4. To promote any registered user directly in MongoDB (`mongosh`):
   ```javascript
   db.Customer.updateOne({ email: "agent@swiftparcel.in" }, { $set: { role: "agent" } });
   ```

---

## Run & Test Instructions

### Backend (Express API)

```bash
cd backend
cp .env.example .env
npm install
node seed.js
node server.js
# or: npm start
```

Run the automated backend integration & unit test suite (`node --test`):

```bash
cd backend
npm test
```

### Frontend (React + Vite)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

To generate the production bundle and verify code-split chunks:

```bash
cd frontend
npm run build
```

---

## API Endpoints Overview (`/api/v1/`)

| Method | Endpoint | Access | Purpose |
|--------|----------|--------|---------|
| POST | `/api/v1/auth/register` | Public | Register customer (bcrypt hash, role forced to `customer`) |
| POST | `/api/v1/auth/login` | Public | Verify password, issue 1h JWT `{ id, role }` |
| GET | `/api/v1/hubs` | Public | List all hubs (60s `node-cache`, `X-Cache: MISS \| HIT`) |
| PATCH | `/api/v1/hubs/:id` | Agent | Toggle `isOperational` and invalidate `hubs:all` cache |
| POST | `/api/v1/parcels` | Customer | Validate payload before DB call, verify hub/role, compute charge, emit event |
| GET | `/api/v1/parcels/my` | Customer | List logged-in customer parcels sorted newest first |
| GET | `/api/v1/parcels` | Agent | List all parcels for Agent Panel status queue |
| GET | `/api/v1/parcels/track/:trackingId` | Public | Public non-PII milestone timeline (excludes recipient details & remarks) |
| GET | `/api/v1/parcels/:id/proof` | Owner / Agent / Admin | Protected ePOD proof (`receiverName`, `deliveryNotes`) and internal remarks |
| PATCH | `/api/v1/parcels/:id/cancel` | Owner only | Atomically cancel parcel only when status is `booked` |
| PATCH | `/api/v1/parcels/:id/status` | Agent | Atomically advance status forward (`booked -> in-transit -> out-for-delivery -> delivered`, optional ePOD) |
| GET | `/api/v1/admin/stats` | Admin | Aggregate shipment, revenue, hub, and role KPIs |
| POST | `/api/v1/admin/hubs` | Admin | Create new dispatch hub and invalidate `hubs:all` cache |
| GET | `/api/v1/admin/users` | Admin | List registered accounts (passwords excluded) |
| PATCH | `/api/v1/admin/users/:id/role` | Admin | Update user RBAC role (`customer \| agent \| admin`) |

---

## Task 3: Richardson Maturity Model Assessment

SwiftParcel's REST API reaches **Level 2 (Resources, HTTP Verbs, and Status Codes)** of the Richardson Maturity Model.
Every domain entity is modeled as distinct resource URIs (`/api/v1/auth/*`, `/api/v1/hubs`, `/api/v1/parcels/*`, `/api/v1/admin/*`) accessed through semantic HTTP methods (`GET`, `POST`, `PATCH`) with standardized HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`), while stopping short of Level 3 because responses do not embed HATEOAS hypermedia control links.

---

## Task 2: Matched Lazy-Loading Bundle Size Comparison (`npm run build`)

Both measurements below were executed on the exact same current frontend codebase (`App.jsx` toggled between eager `import AgentPanel` and `React.lazy(() => import('./pages/AgentPanel'))`):

| Build Configuration | Main JS Bundle File | Main JS Size (Raw) | Main JS Size (Gzip) | Separate `AgentPanel` Chunk |
|---------------------|---------------------|--------------------|---------------------|-----------------------------|
| Before Lazy Loading (`AgentPanel` eager) | `dist/assets/index-Bn6e3BTP.js` | `418.41 kB` | `117.83 kB` | None (bundled in main chunk) |
| After Lazy Loading (`React.lazy` + `Suspense`) | `dist/assets/index-aXmawLhv.js` | `409.61 kB` | `116.25 kB` | `dist/assets/AgentPanel-BETY3pX5.js` (`8.65 kB` / `2.96 kB` gzip) |

*Note: On the baseline 4-page exam build prior to adding extension pages, the same lazy split reduced the main bundle from `314.97 kB` (`94.81 kB` gzip) to `310.05 kB` (`94.18 kB` gzip) with a `6.53 kB` `AgentPanel` chunk.*

---

## Task 5(b) & Real-World Networking Performance Benchmarks

### 1. Hub Cache Response Times (`GET /api/v1/hubs`)
*(Measured locally against `http://127.0.0.1:5000/api/v1/hubs` via HTTP client and Express `requestLogger`; verify in Postman to capture the Postman header screenshot for your PDF report.)*

| Request Type | Run 1 | Run 2 | Run 3 | Average |
|--------------|-------|-------|-------|---------|
| `X-Cache: MISS` (MongoDB query, client / server) | `25.36 ms` (`19.01 ms`) | `10.72 ms` (`4.74 ms`) | `12.77 ms` (`5.13 ms`) | `16.28 ms` (`9.63 ms`) |
| `X-Cache: HIT` (`node-cache`, client / server) | `12.66 ms` (`1.22 ms`) | `3.94 ms` (`1.69 ms`) | `2.27 ms` (`0.79 ms`) | `6.29 ms` (`1.23 ms`) |

**Interpretation:** Serving `GET /api/v1/hubs` from in-memory `node-cache` eliminates the MongoDB query round-trip and BSON deserialization overhead, reducing average server-side processing time from `9.63 ms` on `MISS` down to `1.23 ms` on `HIT` (a 7.8× server speedup and 2.6× end-to-end latency reduction).

### 2. Additional Measured System Benchmarks (`npm test` TAP Run)

| Scenario | Observed Log / Output | Latency | Outcome |
|----------|-----------------------|---------|---------|
| Pre-DB `validateParcel` (`POST /api/v1/parcels` invalid body) | `[POST] [/api/v1/parcels] [400] [0.91 ms]` | `0.91 ms` | Rejected before any MongoDB query (`0` DB calls) |
| Non-blocking Async Event (`POST /api/v1/parcels` valid booking) | `[POST] [/api/v1/parcels] [201] [34.16 ms]` logged ~`2000 ms` before `[NOTIFY] done` | `34.16 ms` | API returns `201` immediately without awaiting 2s SMS work |
| Atomic Concurrency Guard (`cancel` vs `status` in `Promise.all`) | `[PATCH] .../status [400] [28.02 ms]` & `[PATCH] .../cancel [200] [32.09 ms]` | `~30 ms` | Exactly one `200` and one `400`; zero overwrite |
| Simulated Auth DB Error (`verifyLiveRole` failure) | `[GET] [/api/v1/parcels/my] [500] [3.04 ms]` | `3.04 ms` | Clean `500` JSON via global `errorHandler`, not masked as `401` |

---

## Task 5(d): Horizontal Scaling Analysis (3 Instances Behind a Load Balancer)

1. **`node-cache` failure:** Each of the 3 backend instances maintains an isolated in-memory cache, so `PATCH /api/v1/hubs/:id` only deletes `'hubs:all'` on the single instance that receives it while the other 2 instances continue serving stale hub states.
2. **`EventEmitter` failure:** An in-process `EventEmitter` delivers `'parcel-booked'` events only inside the single Node worker handling the HTTP request, dropping pending SMS jobs if that process crashes or restarts.
3. **Stateless replacements:** Replace `node-cache` with a centralized shared **Redis** cache so reads and invalidations are globally consistent across all 3 instances.
4. **Distributed messaging:** Replace `EventEmitter` with a durable message queue such as **BullMQ (Redis-backed)** or **RabbitMQ** so any stateless instance can enqueue and process background notifications reliably.

---

## Verified UI Screenshots (`docs/screenshots/`)

| View | Preview |
|------|---------|
| Login & Auth Split (`/`) | ![Login Page](docs/screenshots/login-page.png) |
| My Parcels & Styled Dropdowns (`/my-parcels`) | ![My Parcels](docs/screenshots/my-parcels-dropdowns.png) |
| Code 128 Waybill Modal | ![Waybill Code 128](docs/screenshots/waybill-code128.png) |
| Book Parcel (`/book`) | ![Book Parcel](docs/screenshots/book-parcel.png) |
| Public Tracking Portal (`/track`) | ![Track Parcel](docs/screenshots/track-parcel.png) |
| Agent Dispatch Panel (`/agent`) | ![Agent Panel](docs/screenshots/agent-panel.png) |
| Admin Control Tower (`/admin`) | ![Admin Panel](docs/screenshots/admin-panel.png) |

---

## PDF Submission Evidence Checklist (`D25CE145_SetA_Report.pdf`)

Capture the following local tool screenshots for your final PDF submission:
- `MyParcelsPage` showing `ParcelCard` badges and filter dropdown (also saved in `docs/screenshots/my-parcels-dropdowns.png`).
- Postman showing `POST /api/v1/parcels` returning `201`.
- Postman showing a `400` (`ValidationError` / `CastError`) or `409` (duplicate email) error response.
- Terminal `npm run build` output showing `AgentPanel-*.js` + Chrome DevTools Network tab (Slow 3G) when navigating to `/agent`.
- Postman response headers showing `X-Cache: MISS` then `X-Cache: HIT` on `GET /api/v1/hubs`.
- Backend terminal log showing `[POST] [/api/v1/parcels] [201]` logged before `[NOTIFY] done`.
- MongoDB Compass showing a saved document inside the `Parcel` collection (`mongodb://127.0.0.1:27017/swiftparcel`).
