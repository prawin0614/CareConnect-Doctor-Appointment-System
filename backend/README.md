# CareConnect Backend

CareConnect is a Node.js/Express backend for a doctor appointment application. It
provides authentication, patient and doctor profiles, specialty and clinic
management, doctor availability, appointment workflows, reviews, notifications,
and administrator operations.

The complete endpoint reference is in [docs/API.md](./docs/API.md).

## Technology stack

- Node.js and CommonJS
- Express 5
- MongoDB-compatible database through Mongoose
- Zod request validation
- JWT bearer authentication
- bcryptjs password hashing
- Luxon for `Asia/Kolkata` business-time handling
- Node's built-in test runner
- Newman for the optional Postman/API test runner

## Prerequisites

Neither package declares an `engines` field. The backend's Mongoose version
requires Node.js 20.19 or later; Expo/React Native currently requires Node.js
22.13 or later in the 22.x line, or 24.3 or later in the 24.x line. For the
whole project, use a supported Node.js 24 LTS release (npm is included).

You also need:

- npm
- MongoDB Community Server running locally on `127.0.0.1:27017`

## Installation

```powershell
Set-Location .\backend
npm.cmd install
Copy-Item .env.example .env
```

Edit `.env` locally. Never commit `.env` or paste its values into tickets,
documentation, logs, or chat.

## Environment variables

| Variable | Description |
|---|---|
| `NODE_ENV` | Optional runtime mode. Only the exact value `test` selects the isolated API-test database configuration. |
| `MONGODB_URI` | Local MongoDB URI for normal startup; defaults in `.env.example` to `mongodb://127.0.0.1:27017/careconnect`. |
| `TEST_MONGODB_URI` | Required only when `NODE_ENV=test`; points to a separate local test database. |
| `TEST_DATABASE_NAME` | Required in test mode and must match the database name in `TEST_MONGODB_URI`. |
| `JWT_SECRET` | Secret used to sign and verify login bearer tokens. |
| `PORT` | HTTP port; defaults to `5000` when omitted. |
| `CORS_ORIGINS` | Comma-separated browser origins allowed by the API; leave empty for native-only clients. |
| `ADMIN_EMAIL` | Required by `npm.cmd run seed:admin`; email for administrator provisioning. |
| `ADMIN_PHONE` | Required by `npm.cmd run seed:admin`; phone number for administrator provisioning. |
| `ADMIN_PASSWORD` | Required by `npm.cmd run seed:admin`; password for administrator provisioning. |
| `REMINDER_WORKER_ENABLED` | Set to `false` to disable the in-process due-reminder worker; defaults to enabled. |
| `REMINDER_WORKER_INTERVAL_MS` | Worker polling interval in milliseconds; values below 1000 use the 30-second default. |
| `CLOUDINARY_CLOUD_NAME` | Optional for application startup; required for doctor photo uploads. |
| `CLOUDINARY_API_KEY` | Optional for application startup; required for doctor photo uploads. |
| `CLOUDINARY_API_SECRET` | Optional for application startup; required for doctor photo uploads. Keep it only in the backend `.env`. |

Test mode fails closed: it requires `MONGODB_URI`, `TEST_MONGODB_URI`, and
`TEST_DATABASE_NAME`. It rejects the primary database name and never falls back
to `MONGODB_URI` as the test database.

Login tokens expire after one hour. This duration is fixed in the controller;
there is no `JWT_EXPIRES_IN` environment setting.

## Local development

```powershell
node server.js
```

`server.js` loads `.env`, connects to the configured database, and listens on
`PORT` (or `5000`). The health endpoint is:

```text
GET http://127.0.0.1:5000/api/v1/health
```

To provision the one-time administrator, set `ADMIN_EMAIL`, `ADMIN_PHONE`, and
`ADMIN_PASSWORD` in the local `.env`, then run `npm.cmd run seed:admin` from
`backend\`. Do not create an administrator through public registration.

Cloudinary is not needed to start the API. Configure the three Cloudinary
variables only when testing `POST /api/v1/doctors/profile/photo`. Each developer
must use their own Cloudinary account or an authorized shared development
account. The frontend receives only the resulting secure photo URL.

Use the API reference for registration, login, and role-specific workflows.

## Database configuration

Normal startup requires `MONGODB_URI`; the default local database is
`careconnect`. The standalone local MongoDB connection uses no TLS/SSL,
authentication, or Azure-specific retry options. The application uses Mongoose
and does not create or reset collections automatically. Appointment, review,
and audit history is retained through status changes and soft deactivation.

For API tests, use the separate `careconnect_test` database. Run these commands
in the same PowerShell session before using the validated runner:

```powershell
$env:NODE_ENV = "test"
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect_test"
$env:TEST_DATABASE_NAME = "careconnect_test"
npm.cmd run test:api
```

The test guard verifies that the test database differs from `careconnect`.
Newman tests create records and do not automatically clean them up. Do not
change the test URI to `careconnect`.

## npm scripts

| Script | Purpose |
|---|---|
| `npm.cmd test` | Runs the registered Node test suite. |
| `npm.cmd run test:api` | Validates test configuration, starts the test-mode server, waits for `/api/v1/health`, then runs Newman. |
| `npm.cmd run start:api-test` | Starts the validated API-test server only. |
| `npm.cmd run seed:admin` | Creates/provisions an administrator using the script's environment inputs. |

The API-test runner does not drop or reset database collections.

The Postman files use a separate local environment file. Copy the safe template
before importing/running it:

```powershell
Copy-Item .\postman\CareConnect_Local.postman_environment.example.json .\postman\CareConnect_Local.postman_environment.json
```

The local environment is ignored by Git. Add disposable patient/doctor test
passwords locally before running the collection; never export those values,
tokens, or admin credentials.

## Project structure

```text
backend/
├── config/          Database and API-test configuration
├── controllers/     HTTP handlers and business workflows
├── middleware/      JWT authentication and role authorization
├── models/          Mongoose schemas
├── routes/          Express route modules
├── services/        Notifications and reminder scheduling
├── scripts/         Admin provisioning and API-test startup/runner
├── utils/           Shared timezone helpers
├── validators/      Zod request schemas
├── tests/            Node test-runner tests
├── postman/          Postman collection, environment, and test guide
├── server.js        Application composition and startup
└── package.json     Dependencies and scripts
```

## Troubleshooting

- **Database configuration error:** confirm local MongoDB is running and
  `MONGODB_URI` is set. For test mode, set both test variables and use a
  separate database.
- **Authentication failures:** send `Authorization: Bearer <JWT>` and verify
  `JWT_SECRET` is the same value used when the token was issued.
- **Doctor cannot publish availability:** only approved doctors may publish it.
- **Appointment slot unavailable:** check doctor availability, slot duration,
  breaks, clinic opening hours, appointment status, and `Asia/Kolkata` time.
- **Review rejected:** only the patient who owns a `COMPLETED` appointment may
  review it, and each appointment accepts one review.
- **Port already in use:** change `PORT` or stop the process using the port.
- **Reminder delivery:** the worker persists retries, but the default notification
  provider is intentionally unavailable until an application provider is
  configured.
- **API-test startup refused:** the runner requires `NODE_ENV=test`,
  `TEST_MONGODB_URI`, a matching `TEST_DATABASE_NAME`, and an available port.
- **Postman data accumulates:** the collection has mutating requests and no
  automatic cleanup. Use only the isolated test database.

## API reference

See [docs/API.md](./docs/API.md) for authentication, endpoint contracts,
validation errors, examples, appointment transitions, timezone rules, Postman
usage, and implementation limitations.

See [docs/TESTING.md](./docs/TESTING.md) for verified test commands and the
isolated-database requirements for Newman.
