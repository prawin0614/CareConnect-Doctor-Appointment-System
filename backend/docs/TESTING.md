# CareConnect Testing

Run commands in PowerShell. Use `npm.cmd` because PowerShell may block the
`npm.ps1` shim under the local execution policy.

## Backend unit and integration tests

Run from `backend\`:

```powershell
npm.cmd test
```

This runs the registered Node test files without starting the production API
or using the configured production MongoDB URI. It includes controller,
model, middleware, route, validation, timezone, and API-test-runner checks.

## Frontend tests and TypeScript

Run from `frontend\`:

```powershell
npm.cmd test
npm.cmd run typecheck
```

The Jest suite uses Jest Expo and React Native Testing Library. TypeScript
validation runs `tsc --noEmit`; neither command requires an Android device.

## Android export and local run

From `frontend\`:

```powershell
npx.cmd expo export --platform android
npm.cmd run android
```

The export writes the JavaScript bundle and metadata to `frontend/dist`; it is
not a signed APK. `npm.cmd run android` uses the Android SDK and starts/builds
the native app on an emulator or connected device.

## Newman API collection

The safe Postman environment template is
`backend/postman/CareConnect_Local.postman_environment.example.json`. Copy it
to the ignored path `backend/postman/CareConnect_Local.postman_environment.json`
and set disposable test passwords locally before using Newman. Admin requests
also require an already provisioned admin and local admin credentials.

The API runner requires a reachable MongoDB instance, uses a dedicated test
database, starts its own server, waits for `/api/v1/health`, and then invokes
the collection:

```powershell
# Run from backend\ in the same PowerShell session.
$env:NODE_ENV = "test"
$env:MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect"
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect_test"
$env:TEST_DATABASE_NAME = "careconnect_test"
npm.cmd run test:api
```

Never set the test URI to the primary database. The test runner checks that
the test database name differs from the primary database name. Newman creates
records without cleanup, so use only a disposable local `careconnect_test`
database. The collection covers only some API workflows; see
[API.md](./API.md) for all implemented routes. Doctor photo upload requires
Cloudinary configuration on the backend and is not included in the collection.

## Recorded results

The following test and TypeScript results were freshly executed in the
workspace on 2026-11-27 during the documentation task:

| Check | Result |
|---|---|
| Backend `npm.cmd test` | Passed: 270 tests |
| Frontend `npm.cmd test` | Passed: 145 tests across 37 suites |
| Frontend `npm.cmd run typecheck` | Passed |

The Android Expo export last succeeded earlier on 2026-11-27; it was not
rerun during the documentation-only changes. The export is generated output
and is not a distributable APK. An earlier Newman report
dated 2026-11-01 records 37 requests and 42 assertions with no failures, but
also lists blocked/skipped admin and doctor-profile workflows. This is
historical and does not establish that the current live database or Cloudinary
integration works.

Newman is not run as part of routine documentation validation because it
creates database records. Run it only after confirming the isolated test
database is safe to mutate.
