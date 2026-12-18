# Architecture and Internals

Employee Leave Tracker — design decisions, component breakdown, a trace of
how a request is handled, and the container setup.

---

## 1. Overview

Three containers on one Docker network:

```
        Browser
           │  http://localhost:5173
           ▼
┌──────────────────────┐
│  frontend (nginx)    │   static React bundle
│                      │   /api/* ──► proxy
└──────────┬───────────┘
           │  http://backend:4000
           ▼
┌──────────────────────┐
│  backend (Node)      │   Express + Prisma
└──────────┬───────────┘
           │  postgres://postgres:5432
           ▼
┌──────────────────────┐
│  postgres            │   named volume: pgdata
└──────────────────────┘
```

The browser only ever talks to one origin — nginx. Requests for `/api/*`
are forwarded to the backend container internally. **This is why the
application needs no CORS configuration at all:** from the browser's point
of view there is a single server.

The backend is stateless. It holds no sessions and no in-memory data, so
it could be scaled to several instances without changes.

---

## 2. Stack decisions

**PostgreSQL over MySQL/SQLite.** Leave type and status are closed sets of
values, and Postgres `ENUM` types let the database reject anything outside
them. `DATE` stores a calendar day with no time or zone attached, which is
what a leave day actually is. SQLite would have been simpler to run but has
neither type, and a file-backed database sits awkwardly with containers.

**Prisma over raw SQL.** One `schema.prisma` file is the single source of
truth: it generates the migration SQL, which is committed to the repo, and
a typed client. The trade-off is a layer between the code and the SQL —
accepted here because the queries are simple. For reporting-style queries
with aggregation I would drop to `prisma.$queryRaw`.

**Express 5.** Version 5 forwards a rejected promise from an `async` route
handler to the error middleware automatically. Under Express 4 every
controller would need `.catch(next)` or a request would hang until it timed
out. This is the reason no controller in this project contains `try/catch`.

**JWT over server-side sessions.** No session store to run or share between
instances. The cost is that a token cannot be revoked before it expires,
which is why the lifetime is short (1 hour).

**React + Vite.** Vite builds to plain static files, which means the
production image can be nginx with no Node runtime in it at all.

---

## 3. Data model

```prisma
User
  id, email (unique), passwordHash, name,
  role: EMPLOYEE | MANAGER, department?, createdAt

LeaveRequest
  id, employeeId → User
  type: ANNUAL | SICK | UNPAID
  startDate, endDate        (DATE)
  reason?
  status: PENDING | APPROVED | REJECTED
  reviewedById → User?, reviewedAt?, reviewNote?
  createdAt
```

**Two relations to the same table.** A user files requests and may also
review them, so `LeaveRequest` has two foreign keys back to `User`. Prisma
requires each to be named — `"Requester"` and `"Reviewer"` — otherwise it
cannot tell which key a given relation field belongs to.

**Deletion rules differ by meaning.** `employeeId` is `ON DELETE RESTRICT`:
a user with leave history cannot be deleted, because the request would lose
its owner. `reviewedById` is `ON DELETE SET NULL`: if a manager leaves the
company the decision still stands, it simply no longer names a person.

**Indexes.** `employeeId` and `status` are both indexed because both are
`WHERE` clauses the application actually issues — employees list their own
requests by `employeeId`, managers filter by `status`. `email` is unique,
which also gives it an index, used on every login.

**Review note, added as a second migration.** `reviewNote` arrived after
the initial schema, as its own migration rather than an edit to the first
one. Migrations are an append-only history: once applied to a database,
an existing migration must never change, or databases that already ran it
would diverge from fresh ones. The column is nullable so the migration is
safe on a table that already has rows. Rejections require a note — an
employee turned down is owed a reason — and that rule lives in the
service, while trimming and the 500-character cap live in the controller.

**Passwords.** Stored as bcrypt hashes with a cost factor of 10. bcrypt is
deliberately slow and salts each hash, so two users with the same password
produce different rows and brute-forcing is expensive.

---

## 4. Key components

### Backend layering

Each module is three files with one responsibility each:

| File | Knows about | Does |
|---|---|---|
| `*.routes.js` | HTTP paths, middleware | Declares which paths exist and who may reach them |
| `*.controller.js` | `req` / `res` | Validates input, calls the service, chooses the status code |
| `*.service.js` | the database | Business rules. **Never touches `req` or `res`** |

The service boundary is the important one. `leaves.service.js` could be
called from a CLI script or a test with no HTTP involved, because it takes
plain arguments and returns plain data.

### Shared pieces

- **`lib/prisma.js`** — one `PrismaClient` for the whole process. Each
  client opens its own connection pool, so creating one per request
  exhausts the database's connection limit under load.
- **`lib/errors.js`** — `AppError` carries the HTTP status it should
  become. Services throw `new AppError(409, '…')`; only the error handler
  knows that this is HTTP.
- **`lib/validate.js`** — input parsing that either returns a clean value
  or throws a 400, so controllers stay short and every bad-input response
  has the same shape.
- **`middleware/authenticate.js`** — *who are you.* Verifies the token,
  sets `req.user`, or throws 401.
- **`middleware/authorize.js`** — *what may you do.* A factory:
  `authorize('MANAGER')` returns middleware, so it can be configured per
  route. Throws 403.
- **`middleware/errorHandler.js`** — the single place that turns an error
  into a response.

### CRUD coverage and the rules behind it

| Resource | Create | Read | Update | Delete |
|---|---|---|---|---|
| Employee | manager | any signed-in user | manager: name, department, role | manager, only without leave history |
| Leave request | owner | owner, or any manager | owner while pending; manager decides via `/status` | owner withdraws while pending |

- **Editing and deciding are separate routes.** `PATCH /leaves/:id` lets an
  owner change their own pending request; `PATCH /leaves/:id/status` is a
  manager's decision. Different people with different rules get different
  endpoints, so neither can be used to do the other's job — the edit
  endpoint does not accept `status` at all.
- **Once decided, a request is frozen.** Edit and withdraw share a
  `findOwnPending` helper that refuses anything not `PENDING` with a 409.
  Changing a decided request would rewrite what the manager actually
  approved.
- **An edit re-runs the overlap check excluding itself.** Otherwise moving
  your own request by a day would collide with the request being moved.
- **Deleting an employee with history is refused by the database.**
  `employeeId` is `ON DELETE RESTRICT`, so Postgres raises a foreign-key
  violation, which Prisma reports as `P2003` and the service turns into a
  409. The application does not re-check this itself — the constraint is
  the rule.
- **A manager cannot delete themselves or change their own role**, which
  stops the last manager locking everyone out of approvals.

### Dashboard

`GET /leaves/summary` uses Prisma's `groupBy`, which runs as a single SQL
`GROUP BY status`. Postgres does the counting instead of every row being
sent to Node and counted there. Statuses with no rows are absent from a
`GROUP BY` result, so the service starts each count at zero.

The route is declared **before** `/:id` in the router. Express tries routes
in registration order, and `/:id` would otherwise capture the word
`summary` as an id and reject it with a 400.

### Frontend

- **`api.js`** — one `fetch` wrapper. Attaches the bearer token, unwraps
  JSON, converts a non-2xx response into a thrown `Error` carrying the
  server's message, and handles an expired token in one place.
- **`auth.jsx`** — React context holding the current user, read by the
  navigation, the route guards and the pages.
- **`App.jsx`** — routes plus a `Protected` wrapper.
- **`SummaryCards.jsx`** — the dashboard counts. Takes a `refreshKey` prop;
  the parent bumps it after any change, which re-runs the component's
  effect and refetches.

---

## 5. How a request works internally

Tracing `PATCH /api/leaves/42/status` with body `{"status":"APPROVED"}`,
sent by a signed-in manager.

**1 — nginx.** The browser requests `/api/leaves/42/status` from
`localhost:5173`. nginx matches `location /api/` and proxies to
`http://backend:4000`. `backend` is the compose service name; Docker's
embedded DNS resolves it to that container's address on the private
network.

**2 — Express pipeline.** `app.js` registers middleware in order, and a
request passes through each in turn until something sends a response:

```
logger → express.json() → route handlers → 404 handler → errorHandler
```

The logger prints the method and URL. `express.json()` parses the body into
`req.body`; without it `req.body` is `undefined`.

**3 — Router match.** `app.use('/api/leaves', leaveRoutes)` strips the
prefix, so the router sees `/42/status` and matches
`router.patch('/:id/status', …)`. `req.params.id` is the string `"42"`.

**4 — `authenticate`.** Declared with `router.use(authenticate)`, so it
runs before every handler in this router. It splits the `Authorization`
header, checks the scheme is `Bearer`, and calls `jwt.verify`, which
recomputes the signature using `JWT_SECRET` and rejects the token if it
does not match or has expired. On success it sets
`req.user = { id, role }` from the payload and calls `next()`.

A JWT is **signed, not encrypted** — anyone holding it can read the
payload. The signature proves it was not altered. This is why the payload
contains only the user id and role, and nothing sensitive.

**5 — `authorize('MANAGER')`.** Compares `req.user.role` against the
allowed list. An employee reaching this point gets a 403 and the request
goes no further.

**6 — Controller.** `requireFields` checks `status` is present.
`parseEnum` restricts it to `APPROVED` or `REJECTED` — `PENDING` is the
starting state, not a decision a manager can set. `parseId` converts
`"42"` to the number `42`, because the column is an `INTEGER` and passing a
string would surface as a Prisma error (a 500) rather than a 400.

**7 — Service.** `reviewLeave(42, reviewerId, 'APPROVED')` runs three
checks before writing:

- the request exists, else **404**
- its status is still `PENDING`, else **409** — a decision is final, so a
  manager cannot silently flip an approval weeks later
- the reviewer is not the requester, else **403**

It then issues one `UPDATE` setting the status, `reviewedById` and
`reviewedAt`, and returns the row with the employee and reviewer joined in.

**8 — Response.** The controller sends `res.json(leave)` — 200 with the
updated record.

**9 — If anything threw.** A rejected promise from the async controller is
passed to `errorHandler` by Express 5. That function is declared with
**four** parameters — Express identifies error handlers by arity, so
removing `next` would silently turn it into ordinary middleware that never
runs. It reads `err.status`, logs only genuine 500s, and responds
`{ "error": … }`. Unexpected errors return a generic message so that
internal details never reach the client.

### Where authorization actually happens

`GET /api/leaves` returns different rows for different callers:

```js
if (user.role === 'EMPLOYEE') where.employeeId = user.id;
else if (employeeId)          where.employeeId = employeeId;
```

The role comes from the verified token. An employee passing
`?employeeId=7` still receives only their own rows, because the role branch
is evaluated first and pins the filter.

**The frontend's route guards are convenience, not security.** Anyone can
edit a URL or call the API directly with `curl`. Every protection in this
application is enforced server-side, from the token.

One related detail: requesting another employee's leave by id returns
**404, not 403**. A 403 would confirm that the record exists.

---

## 6. Error handling

| Status | Meaning here |
|---|---|
| 400 | Malformed input — missing field, bad date format, unknown enum value, or a rejection without a note |
| 401 | No token, malformed token, expired token, or wrong credentials |
| 403 | Authenticated but not permitted — employee attempting a review |
| 404 | Does not exist, **or exists but is not yours** |
| 409 | Conflict — duplicate email, overlapping leave, already-decided request |

Login answers with the same message whether the email is unknown or the
password is wrong, so the endpoint cannot be used to discover which
accounts exist.

---

## 7. Docker setup

### Backend image

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./        # manifests first
RUN npm ci --omit=dev        # cached unless dependencies change
COPY prisma ./prisma
RUN npx prisma generate      # needs the schema present
COPY . .
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && node src/server.js"]
```

**Why the manifests are copied before the source.** Docker caches each
layer and invalidates everything after the first changed one. Copying
`package*.json` alone means an edit to application code does not reinstall
`node_modules`; only a dependency change does.

`npm ci --omit=dev` installs exactly the versions in `package-lock.json`
and skips development tooling, so `nodemon` never reaches the image.

`migrate deploy` applies committed migrations without prompting — the
deployment counterpart to `migrate dev`, which is interactive and can
reset data. A freshly cloned repository therefore produces a working
database with no manual step.

### Frontend image — multi-stage

```dockerfile
FROM node:20-alpine AS build       # stage 1: compile
...
RUN npm run build

FROM nginx:alpine                  # stage 2: serve
COPY --from=build /app/dist /usr/share/nginx/html
```

Only the built `dist` folder crosses between stages. Node, Vite and every
development dependency stay in the discarded build stage, so the shipped
image is nginx plus static files.

`nginx.conf` uses `try_files $uri $uri/ /index.html` so that client-side
routes such as `/my-leaves` still return the application on a page refresh
instead of a 404.

### Compose

- **Named volume `pgdata`** holds the database files outside the container,
  so `docker compose down` and a rebuild do not lose data. Only
  `down -v` removes it.
- **Healthcheck** runs `pg_isready` until Postgres actually accepts
  connections.
- **`depends_on: condition: service_healthy`** makes the backend wait for
  that check rather than merely for the container to exist. Without it the
  first migration races Postgres' startup and the API crashes on boot.
- **Service-name DNS:** `DATABASE_URL` points at host `postgres`, which
  Docker resolves on the internal network. No IP addresses anywhere.
- Postgres is published on host port **5433** because a locally installed
  Postgres commonly occupies 5432; inside the network it is still 5432.

---

## 8. Considered and deferred: partial approval

While building the review flow I considered a realistic case: an employee
asks for three days and the manager can spare only two. As built, a manager
can approve or reject the whole request, nothing in between, so the
employee would have to withdraw and refile.

Supporting this properly is a data-model change, not a UI tweak:

- **Requested and granted dates must be stored separately.** Overwriting
  the requested dates would destroy the record of what the employee
  actually asked for. That means new `approvedStartDate` and
  `approvedEndDate` columns.
- **The status needs a decision.** Either `APPROVED` with a narrower
  granted range, or a new `PARTIALLY_APPROVED` value. I would choose the
  former: a fourth status has to be handled by every status check in the
  code, while "granted range differs from requested range" can be derived.
- **The overlap rule changes.** An approved request should block only its
  granted days, while a pending one still blocks everything it asked for.
- **New validation.** The granted range must sit inside the requested one.
- **The review UI needs date inputs**, not just two buttons.

I left it out because it touches the schema, the overlap rule, validation
and the UI at once — in a timeboxed build that is the riskiest kind of
change, and the core flow is complete without it. The review note covers
the most common real need, explaining a decision, at a fraction of the
cost: a manager can reject with *"I can approve the 22nd and 23rd — please
refile for those"*.

---

## 9. Known limitations

Stated deliberately — these are the things I would address next, not
oversights I am unaware of.

- **The overlap check is check-then-insert.** Two requests arriving
  simultaneously could both pass it. The correct fix is a Postgres
  `EXCLUDE` constraint over a `daterange` with a GiST index, which makes
  overlap impossible at the storage layer. Duplicate emails are already
  handled this way — the unique constraint is the referee and the service
  catches Prisma's `P2002`.
- **No `CHECK (endDate >= startDate)` in the database.** The API enforces
  it; the database does not.
- **The token is stored in `localStorage`**, which is readable by any
  script on the page and therefore exposed to XSS. An `httpOnly` cookie
  would not be, at the cost of needing CSRF protection.
- **No token revocation or refresh.** A stolen token is valid until it
  expires.
- **No automated tests.** The verification done was manual: each endpoint
  exercised for both roles, including the failure paths (403, 404, 409).
- **No pagination.** `GET /leaves` returns every matching row, which is
  fine at this scale and would not be beyond a few thousand.
- **`JWT_SECRET` has a development default in `docker-compose.yml`** so the
  project runs from a clean clone. In a real deployment it would come from
  a secret store and the application would refuse to start without it.
