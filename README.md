# Employee Leave Tracker

A small full-stack leave management application. Employees file leave
requests; managers review them. Built for the MISL fresher assessment
(Option 2).

Everything runs in Docker — one command brings up the database, the API
and the web client, with the schema migrated and demo accounts seeded.

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Database | PostgreSQL 16 | Native `ENUM` and `DATE` types, so invalid states are rejected by the database rather than only by application code |
| ORM | Prisma 6 | Schema-first: one file defines the tables, the migration SQL and the typed client |
| Backend | Node 20 + Express 5 | Express 5 forwards rejected promises from async handlers to the error middleware automatically |
| Auth | JWT (`jsonwebtoken`) + `bcryptjs` | Stateless — the API keeps no session store |
| Frontend | React 18 + Vite + React Router | Vite for fast builds and a small production bundle |
| Serving | nginx (alpine) | Serves the built static files and proxies `/api` to the backend |

---

## Features

- Email + password login, passwords stored as bcrypt hashes
- Two roles: `EMPLOYEE` and `MANAGER`
- Employees file leave requests (annual / sick / unpaid) and see **only their own**
- Managers see every request, filter by status, and approve or reject
- Overlapping requests for the same employee are rejected
- A decided request cannot be decided again
- Managers can attach a note to a decision; **a rejection requires one**
- Employees can edit or withdraw their own request **while it is still pending**
- Managers can add, edit and delete employees — deletion is refused for anyone with leave history
- Dashboard cards on both views: pending / approved / rejected / total, scoped to the viewer's role
- Full audit trail: who reviewed each request, and when

---

## Running it

**Requirements:** Docker Desktop. Nothing else — no local Node or Postgres needed.

```bash
git clone https://github.com/Emon143Nerd/leave-tracker.git
cd leave-tracker
docker compose up --build
```

Then open **http://localhost:5173**

The backend container applies the database migration and seeds the demo
accounts on startup, so the application is usable immediately after the
containers report healthy.

### Demo accounts

| Email | Password | Role |
|---|---|---|
| `manager@misl.test` | `Password123` | MANAGER |
| `emp1@misl.test` | `Password123` | EMPLOYEE |
| `emp2@misl.test` | `Password123` | EMPLOYEE |
| `emp3@misl.test` | `Password123` | EMPLOYEE |

### Ports

| Service | Host | Container |
|---|---|---|
| Web client | 5173 | 80 |
| API | 4000 | 4000 |
| PostgreSQL | 5433 | 5432 |

Postgres is published on **5433** because a locally installed PostgreSQL
commonly holds 5432. Inside the Docker network the port is still 5432.

### Stopping

```bash
docker compose down        # stop, keep the data
docker compose down -v     # stop and delete the database volume
```

---

## API

All routes are prefixed `/api`. Every route except `POST /auth/login`
requires an `Authorization: Bearer <token>` header.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/auth/login` | public | Exchange credentials for a JWT |
| GET | `/auth/me` | any signed-in user | The current user |
| GET | `/employees` | any signed-in user | List employees |
| POST | `/employees` | manager | Create an employee |
| PATCH | `/employees/:id` | manager | Update name, department or role |
| DELETE | `/employees/:id` | manager | Delete (refused if they have leave history) |
| POST | `/leaves` | any signed-in user | File a leave request |
| GET | `/leaves` | any signed-in user | **Employee: own requests. Manager: all** |
| GET | `/leaves/summary` | any signed-in user | Counts by status — own for employees, all for managers |
| GET | `/leaves/:id` | owner or manager | A single request |
| PATCH | `/leaves/:id` | owner | Edit a pending request |
| DELETE | `/leaves/:id` | owner | Withdraw a pending request |
| PATCH | `/leaves/:id/status` | manager | Approve or reject, with an optional note (required to reject) |
| GET | `/health` | public | Liveness check |

`GET /leaves` accepts an optional `?status=`. Both `GET /leaves` and `GET /leaves/summary` accept `?employeeId=` — a manager uses it to narrow to one person (the *My leaves* page passes the caller's own id); an employee is always pinned to their own rows, whatever they send.

### Example

```bash
# Log in
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"manager@misl.test","password":"Password123"}'

# Use the token
curl http://localhost:4000/api/leaves \
  -H "Authorization: Bearer <token>"
```

Errors are always JSON of the form `{ "error": "message" }`.

---

## Project structure

```
leave-tracker/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # models, enums, relations
│   │   ├── migrations/            # generated SQL, committed
│   │   └── seed.js                # demo users
│   ├── src/
│   │   ├── server.js              # starts the HTTP listener
│   │   ├── app.js                 # middleware pipeline and route mounting
│   │   ├── lib/                   # prisma client, AppError, validation
│   │   ├── middleware/            # authenticate, authorize, errorHandler
│   │   └── modules/
│   │       ├── auth/              # routes → controller → service
│   │       ├── employees/
│   │       └── leaves/
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api.js                 # fetch wrapper, token handling
│   │   ├── auth.jsx               # current-user context
│   │   ├── App.jsx                # routes and navigation
│   │   ├── components/
│   │   └── pages/
│   ├── nginx.conf
│   └── Dockerfile
├── docker-compose.yml
├── README.md
└── ARCHITECTURE.md                # design decisions and internals
```

Each backend module is three files: **routes** declare paths and who may
reach them, **controllers** translate HTTP to arguments, **services** hold
the logic and touch the database. Services never see `req` or `res`.

---

## Local development without Docker

Postgres still runs in Docker; the API and client run on the host with hot reload.

```bash
docker compose up postgres -d

cd backend
npm install
cp .env.example .env          # then set DATABASE_URL and JWT_SECRET
npx prisma migrate deploy
npx prisma db seed
npm run dev                   # http://localhost:4000

cd ../frontend
npm install
npm run dev                   # http://localhost:5173
```

Vite proxies `/api` to port 4000 in development, so the frontend code is
identical in both modes.

---

See **[ARCHITECTURE.md](./ARCHITECTURE.md)** for the design decisions, a
line-by-line trace of how a request flows through the API, and the Docker
setup explained.
