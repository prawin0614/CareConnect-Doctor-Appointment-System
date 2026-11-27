# CareConnect

CareConnect is a mobile-first doctor appointment application. Patients discover
doctors and clinics, book and manage appointments, and leave reviews. Doctors
maintain their profiles and availability. Administrators manage users, doctor
verification, clinics, specialties, and schedules.

## Project goals and roles

- **Patient:** register, discover doctors, view doctor details, book and manage
  appointments, receive in-app notifications, and review completed visits.
- **Doctor:** register, create a profile, upload a profile photo, manage
  availability, and manage assigned appointments.
- **Admin:** manage clinics, specialties, patients, doctor verification,
  schedules, reviews, and dashboard summaries.

## Technology and architecture

- Backend: Node.js, Express 5, MongoDB, Mongoose, JWT, Zod, Cloudinary,
  Multer, and Node's built-in test runner.
- Frontend: Expo SDK 58, React Native 0.88, TypeScript, React Navigation,
  Axios, Expo Image Picker, and Expo Secure Store.
- API prefix: `/api/v1`.

```mermaid
flowchart LR
  App[Expo React Native app] -->|HTTPS or local development HTTP /api/v1| API[Express API]
  API -->|Mongoose| DB[(MongoDB)]
  API -->|Doctor image upload| Cloudinary[Cloudinary]
  Cloudinary -->|secure_url| API
  API -->|photoUrl| DB
  DB -->|doctor profile and photoUrl| App
```

Doctor images are uploaded by the authenticated doctor to the backend. The
backend checks MIME type, file signature, and size before sending the image to
Cloudinary. MongoDB stores only the resulting secure URL in `Doctor.photoUrl`;
patient discovery, doctor details, and admin doctor responses use that value.
Cloudinary credentials remain in the backend environment.

## Repository layout

```text
careconnets/
├── backend/
│   ├── config/          Database and API-test configuration
│   ├── controllers/     HTTP handlers and workflows
│   ├── docs/            API and testing references
│   ├── middleware/      Authentication, roles, and upload validation
│   ├── models/          Mongoose schemas
│   ├── postman/         Collection and safe environment template
│   ├── routes/          Express route modules
│   ├── scripts/         Admin provisioning and Newman runner
│   ├── services/        Cloudinary and notification services
│   ├── tests/           Node tests
│   ├── utils/
│   ├── validators/
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── assets/
    ├── src/
    │   ├── api/
    │   ├── components/
    │   ├── constants/
    │   ├── navigation/
    │   ├── screens/     admin, auth, dashboards, doctor, patient
    │   ├── services/
    │   ├── storage/
    │   ├── types/
    │   └── utils/
    ├── .env.example
    ├── App.tsx
    ├── app.json
    └── package.json
```

`frontend/android/` is ignored local native/build output in this workspace.
Expo can generate the native project when running the Android command. Do not
commit generated build output or local signing material.

## Prerequisites

Use Node.js 22.13+ in the 22.x line or 24.3+ in the 24.x line; Node 24 LTS is a
good choice for both Expo/React Native and the backend's Mongoose version.
Install npm with Node.js. Local backend development also requires a running
MongoDB instance. Android development requires Android Studio, Android SDK
platform tools, and an emulator or USB-connected device.

## Getting Started for Team Members

### 1. Clone and install

Run these commands from PowerShell in separate terminals as indicated:

```powershell
git clone <repository-url>
Set-Location .\careconnets\backend
npm.cmd install
Copy-Item .env.example .env
```

In another terminal:

```powershell
Set-Location .\careconnets\frontend
npm.cmd install
Copy-Item .env.example .env
```

Edit each private `.env` file locally. Never commit or share its contents.

### 2. Configure and start MongoDB and the backend

Start MongoDB Community Server (or use an authorized MongoDB deployment). In
`backend/.env`, set `MONGODB_URI`, a strong `JWT_SECRET`, and any other values
needed for your workflow. Generate a JWT secret locally with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

Copy the output directly into the private backend `.env`; do not paste it in
chat, documentation, Postman, or source control. For local setup, the example
URI is `mongodb://127.0.0.1:27017/careconnect`.

Start the API in its own terminal:

```powershell
Set-Location .\backend
node server.js
```

Confirm it is available at
[`http://127.0.0.1:5000/api/v1/health`](http://127.0.0.1:5000/api/v1/health).
The root liveness endpoint is `http://127.0.0.1:5000/`.

To provision the one-time administrator, set `ADMIN_EMAIL`, `ADMIN_PHONE`, and
`ADMIN_PASSWORD` in the backend `.env`, then run this from another terminal in
`backend\`:

```powershell
npm.cmd run seed:admin
```

Public registration supports patient and doctor accounts, not administrators.

### 3. Configure and start the frontend

`EXPO_PUBLIC_API_URL` is optional and is compiled into the client bundle. The
front-end example uses the Android-emulator host address:

| Target | API base URL |
|---|---|
| Android emulator | `http://10.0.2.2:5000/api/v1` (default) |
| Web on the development computer | `http://localhost:5000/api/v1` |
| Physical Android over Wi-Fi | `http://<computer-LAN-IP>:5000/api/v1` |
| Physical Android over USB | Use `adb reverse tcp:5000 tcp:5000` and set `http://127.0.0.1:5000/api/v1` |

For a physical device, the computer and phone must be able to reach each other;
allow the backend port through the local firewall as appropriate. For browser
testing, also set backend `CORS_ORIGINS` to the exact browser origin printed by
Expo (for example `http://localhost:8081`). Native app requests do not require
browser CORS configuration.

Start Expo from the frontend terminal:

```powershell
Set-Location .\frontend
npm.cmd start
```

To build and launch Android with the local Android SDK:

```powershell
npm.cmd run android
```

To run the web version:

```powershell
npm.cmd run web
```

Web authentication stores the token in memory only; reloading the page
requires signing in again. Android uses the platform secure store.

### 4. Configure and test doctor photo upload

Photo upload requires a Cloudinary account. Add the following values to the
private `backend/.env` from your own account or an authorized development
account:

```env
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

These settings are required only for uploads; the backend can start without
them. Restart the backend after changing the environment. The doctor uploads
to `POST /api/v1/doctors/profile/photo` using multipart field `photo` and a
doctor bearer token. JPEG, PNG, and WebP files up to 5 MiB are accepted. Do not
put Cloudinary credentials in the frontend or Postman.

### 5. Import Postman and test APIs

Import `backend/postman/CareConnect_API_Tests.postman_collection.json` and
`backend/postman/CareConnect_Local.postman_environment.example.json` into
Postman. The collection is a partial workflow suite; the Specialty and
Appointment folders are empty and it does not cover every API. See
[backend/docs/API.md](./backend/docs/API.md) for all endpoints.

For Newman, copy the safe environment template to the local ignored filename
`backend/postman/CareConnect_Local.postman_environment.json`. Enter disposable
patient/doctor passwords and any authorized local admin credentials there.
The Newman flow mutates the isolated test database and does not clean up
created records.

## Testing and verification

Run backend tests from `backend\`:

```powershell
npm.cmd test
```

Run the frontend Jest suite and TypeScript check from `frontend\`:

```powershell
npm.cmd test
npm.cmd run typecheck
```

Export the Android JavaScript bundle from `frontend\` (this is not an APK):

```powershell
npx.cmd expo export --platform android
```

Newman API tests require a local MongoDB test database. Set these variables in
the same PowerShell session, from `backend\`, before running the runner:

```powershell
$env:NODE_ENV = "test"
$env:MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect"
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect_test"
$env:TEST_DATABASE_NAME = "careconnect_test"
npm.cmd run test:api
```

The test runner starts the API itself, checks its health endpoint, runs Newman,
and stops the child server. Do not point the test URI at the primary database.

## API and database overview

The backend uses Mongoose models for users, doctors, clinics, specialties,
availability, appointments, reviews, notifications, admin audit records, and
rate-limit buckets. The test-only API mode requires a separate database and
refuses to fall back to the primary URI.

Endpoint methods, paths, roles, request formats, validation, and response
shapes are documented in [backend/docs/API.md](./backend/docs/API.md). Test
commands and isolation requirements are in
[backend/docs/TESTING.md](./backend/docs/TESTING.md).

## Security and production readiness

- Never commit `.env`, local Postman environments, tokens, passwords, database
  connection strings, private keys, or Cloudinary secrets. Use the
  `.env.example` files as templates.
- `EXPO_PUBLIC_*` values are included in the client bundle and are not suitable
  for secrets.
- This workspace did not contain Git metadata during the documentation audit;
  previously committed files/history therefore could not be checked.
- The current local Android main manifest enables cleartext HTTP and the
  release Gradle signing configuration uses the debug keystore. Do not use
  these settings for a production release; production must use HTTPS and a
  properly managed release signing key.
- No production deployment or live Cloudinary upload was performed as part of
  this documentation work. Verify Android camera/gallery behavior and live
  Cloudinary upload manually before release.
- The default notification delivery provider is not a configured production
  integration. Payment workflows are not implemented.

Before creating a GitHub commit, review the complete staged diff and run the
following from the repository root after Git has been initialized or cloned:

```powershell
git status --short
git diff --check
git check-ignore -v backend/.env frontend/.env backend/node_modules frontend/node_modules frontend/dist frontend/android/app/debug.keystore
git ls-files -- backend/.env frontend/.env backend/postman/CareConnect_Local.postman_environment.json
```

Do not push from this task. If any real credential was committed in the past,
`.gitignore` does not remove it from history: rotate the credential and have
the repository owner handle history cleanup.

After the repository has been cloned/initialized and the file review is
complete, these commands stage only the documentation, examples, and ignore
rules created/updated here (not local environment files):

```powershell
git add .gitignore README.md backend/.gitignore backend/.env.example backend/README.md backend/docs/API.md backend/docs/TESTING.md backend/postman/CARECONNECT_POSTMAN_TEST_GUIDE.md backend/postman/CareConnect_Local.postman_environment.example.json frontend/.gitignore frontend/.env.example frontend/README.md
git diff --cached --check
git diff --cached --stat
git status --short
```

## Project status and contribution notes

Authentication, role-based screens, doctor discovery, profile management,
appointments, availability, reviews, notifications, admin workflows, and
backend-persisted doctor photo URLs are implemented. Automated test results
and checks are recorded in [backend/docs/TESTING.md](./backend/docs/TESTING.md);
live database/provider integration and manual Android device checks remain
separate verification steps.

Freshly rerun during this documentation task: backend 270 tests passed;
frontend 145 tests passed across 37 suites; TypeScript validation passed.

Keep changes scoped to the existing architecture, add focused tests for new
behavior, update the relevant documentation, and never commit local
credentials. No deployment is configured by these instructions.
