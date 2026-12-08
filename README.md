# SwiftParcel Courier Booking & Tracking System

ITUE301: Advanced Web Development Frameworks — Set A Implementation.
Full-stack courier booking, hub caching, event-driven notifications, and role-based dispatch platform built with **React (Vite) + Tailwind CSS**, **Express.js**, and **MongoDB with Mongoose**.

---

## Project Structure

```text
.
├── .env.example
├── README.md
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
2. Configure `MONGO_URI` in `backend/.env` (see `backend/.env.example`):
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel
   JWT_SECRET=replace_with_a_strong_64_character_random_secret_key
   FRONTEND_URL=http://localhost:5173
   ```
3. Seed initial hubs (4 hubs, including 1 non-operational hub) and baseline accounts:
   ```bash
   cd backend
   npm install
   node seed.js
   ```
4. To promote any registered user to delivery agent directly in MongoDB (`mongosh`):
   ```javascript
   db.Customer.updateOne({ email: "agent@swiftparcel.in" }, { $set: { role: "agent" } });
   ```

---

## Run Instructions

### Backend (Express API)

```bash
cd backend
cp .env.example .env
npm install
node seed.js
node server.js
# or: npm start
```

The API listens on `http://localhost:5000` exposing endpoints under `/api/v1/`.

### Frontend (React + Vite)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

To generate the production bundle and inspect code-split chunks:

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
| POST | `/api/v1/parcels` | Customer | Validate hub/payload, compute charge, save parcel, emit event |
| GET | `/api/v1/parcels/my` | Customer | List logged-in customer parcels sorted newest first |
| GET | `/api/v1/parcels` | Agent | List all parcels for Agent Panel status queue |
| GET | `/api/v1/parcels/track/:trackingId` | Public | Public non-PII milestone timeline (excludes recipient details & remarks) |
| GET | `/api/v1/parcels/:id/proof` | Owner / Agent / Admin | Protected ePOD proof (`receiverName`, `deliveryNotes`) and internal remarks |
| PATCH | `/api/v1/parcels/:id/cancel` | Owner only | Cancel parcel only when status is `booked` |
| PATCH | `/api/v1/parcels/:id/status` | Agent | Advance status strictly forward (`booked -> in-transit -> out-for-delivery -> delivered`, optional ePOD) |
| GET | `/api/v1/admin/stats` | Admin | Aggregate shipment, revenue, hub, and role KPIs |
| POST | `/api/v1/admin/hubs` | Admin | Create new dispatch hub and invalidate `hubs:all` cache |
| GET | `/api/v1/admin/users` | Admin | List registered accounts (passwords excluded) |
| PATCH | `/api/v1/admin/users/:id/role` | Admin | Update user RBAC role (`customer \| agent \| admin`) |

---

## Task 3: Richardson Maturity Model Assessment

SwiftParcel's REST API reaches **Level 2 (Resources, HTTP Verbs, and Status Codes)** of the Richardson Maturity Model.
Every domain entity is modeled as distinct resource URIs (`/api/v1/auth/*`, `/api/v1/hubs`, `/api/v1/parcels/*`) accessed through semantic HTTP methods (`GET`, `POST`, `PATCH`) with standardized HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`), while stopping short of Level 3 because responses do not embed HATEOAS hypermedia control links.

---

## Task 2: Lazy Loading Bundle Size Comparison (`npm run build`)

| Build Configuration | Main JS Bundle File | Main JS Size (Raw) | Main JS Size (Gzip) | Separate `AgentPanel` Chunk |
|---------------------|---------------------|--------------------|---------------------|-----------------------------|
| Before Lazy Loading | `dist/assets/index-CVrEhxH8.js` | `314.97 kB` | `94.81 kB` | None (bundled in main chunk) |
| After Lazy Loading (`React.lazy` + `Suspense`) | `dist/assets/index-CXkRXeGc.js` | `407.91 kB` | `115.53 kB` | `dist/assets/AgentPanel-CU3As1tN.js` (`8.65 kB` / `2.97 kB` gzip) + `AdminPanel-BeMO2yLQ.js` (`9.33 kB`) |

---

## Task 5(b): Hub Cache Response-Time Measurements (`GET /api/v1/hubs`)

| Request Type | Run 1 | Run 2 | Run 3 | Average |
|--------------|-------|-------|-------|---------|
| `X-Cache: MISS` (MongoDB query, client / server) | `25.36 ms` (`19.01 ms`) | `10.72 ms` (`4.74 ms`) | `12.77 ms` (`5.13 ms`) | `16.28 ms` (`9.63 ms`) |
| `X-Cache: HIT` (`node-cache`, client / server) | `12.66 ms` (`1.22 ms`) | `3.94 ms` (`1.69 ms`) | `2.27 ms` (`0.79 ms`) | `6.29 ms` (`1.23 ms`) |

**Interpretation:** Serving `GET /api/v1/hubs` from in-memory `node-cache` eliminates the MongoDB query round-trip and BSON deserialization overhead, cutting average server-side processing time from `9.63 ms` on `MISS` down to `1.23 ms` on `HIT` (and end-to-end client latency from `16.28 ms` to `6.29 ms`).

---

## Task 5(d): Horizontal Scaling Analysis (3 Instances Behind a Load Balancer)

1. **`node-cache` failure:** Each of the 3 backend instances maintains an isolated in-memory cache, so `PATCH /api/v1/hubs/:id` only deletes `'hubs:all'` on the single instance that receives it while the other 2 instances continue serving stale hub states.
2. **`EventEmitter` failure:** An in-process `EventEmitter` delivers `'parcel-booked'` events only inside the single Node worker handling the HTTP request, dropping pending SMS jobs if that process crashes or restarts.
3. **Stateless replacements:** Replace `node-cache` with a centralized shared **Redis** cache so reads and invalidations are globally consistent across all 3 instances.
4. **Distributed messaging:** Replace `EventEmitter` with a durable message queue such as **BullMQ (Redis-backed)** or **RabbitMQ** so any stateless instance can enqueue and process background notifications reliably.
