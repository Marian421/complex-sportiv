# Complex Sportiv - Football Pitch Booking Platform

Book football pitches online. It started as a thesis project at *Vasile Alecsandri University of Bacău* and was then rebuilt step by step into a system that stays correct when many people use it at once and when parts of it fail.

```mermaid
flowchart LR
  B([Browser]) --> W[Nginx]
  W --> A["API, 3 copies<br/>Express"]
  A --> P[("Postgres<br/>the truth")]
  A <--> R[("Redis<br/>cache, limits, live news")]
  P -- outbox --> K[Worker]
  K <--> R
  K --> M[Email]
  A <--> Y[Payment provider<br/>simulated]
```

## Run it

```bash
docker compose up --build
```

| What | Where |
| --- | --- |
| The site (`ana@example.com` or `admin@example.com`, password `demo1234`) | http://localhost:3000 |
| Every email it sends | http://localhost:8025 |

Payments are simulated. No real money or card data is involved.

## What it guarantees, and how

| Guarantee | How |
| --- | --- |
| One pitch, one team, even with 50 clicks at once | Postgres exclusion constraint on time ranges |
| Pressing "Book" twice books once | Idempotency keys, saved in the same transaction |
| A payment is never lost or counted twice | Signed webhooks, a state machine, automatic refunds |
| An email is never forgotten | Transactional outbox, queue with retries |
| Bookings work while Redis is down | Redis only holds copies; every use has a plan B |
| A new version goes live without failed requests | Readiness checks, connection draining, rolling updates |

## See each problem and its fix

Every step has a git tag before and after, and a script that shows the difference:

```bash
demos/run.sh 2 before   # 50 people book one slot: two of them get it
demos/run.sh 2 after    # exactly one does
```

1 cancelling someone else's booking · 2 double booking · 3 overlaps and time zones · 4 password guessing and stolen logins · 5 lost emails · 6 unpaid holds · 7 restarts under traffic · 8 stopping Redis, the worker, an API copy and Postgres (`after` only) · 9 Kubernetes: see [k8s/README.md](k8s/README.md)

## Measured

On one laptop, opening the availability page while the load grows to 4,000 requests per second:

| | Median | 95% faster than | Postgres CPU |
| --- | --- | --- | --- |
| With Redis | 2.3 ms | 7.8 ms | 0.3% |
| Without Redis | 53 ms | 129 ms | 266% |

Repeat it with `load/browse.js`. Metrics and traces: see the `observe` profile in `docker-compose.yml`.

## Develop

```bash
docker compose up -d postgres redis
cd backend && npm ci && npm test   # against a real Postgres and Redis
cd frontend && npm ci && npm test
```

`backend/`: routes → controllers → services (rules) → repositories (SQL), plus `worker.js`. `frontend/`: React. `payment-provider/`: the simulated payment company.

## Screenshots

**HomePage**

![Homepage screenshot](./frontend/src/assets/homepage.png)

**Login form**

![Login form](./frontend/src/assets/loginForm.png)

**Register form**

![Register form](./frontend/src/assets/registerForm.png)

**Fields page**

![Register form](./frontend/src/assets/fieldsPage.png)

**Slot booking and selecting the date**

![Register form](./frontend/src/assets/bookSlots.png)

**Confirmation of booking**

![Register form](./frontend/src/assets/confirmBooking.png)

**Profile page with history of reservations**

![Register form](./frontend/src/assets/reservationsHistory.png)


