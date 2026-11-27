# CareConnect Automated API Test Report

## Execution

Date: 2026-11-01  
Command:

```powershell
npm.cmd run test:api
```

The local server was started with:

```powershell
node server.js
```

The server connected to Azure DocumentDB successfully. No database records were reset or deleted.

## Newman result

- Requests executed: **37**
- Assertions executed: **42**
- Failed requests: **0**
- Failed assertions: **0**
- Newman exit code: **0**

The collection used unique generated email addresses for patient and doctor registration. Tokens and generated IDs were captured in the local Postman environment and were not persisted in the collection or report.

## Blocked/skipped tests

These requests were intentionally skipped by Postman pre-request guards:

1. Admin login — no `adminEmail` or `adminPassword` was configured.
2. Admin role test route — no `adminToken` was available.
3. Admin clinic creation — no `adminToken` was available.
4. Invalid clinic data — admin authorization was unavailable.
5. Invalid clinic coordinates/opening hours — admin authorization was unavailable.
6. Doctor profile creation — no configured active `specialtyId` or created `clinicId` was available.
7. Duplicate doctor profile — the initial doctor profile was not created.

These are **BLOCKED**, not passed. Admin registration is not available through the public registration endpoint, and the collection does not bypass that authorization requirement. Specialty creation is also not implemented, so an active General Medicine specialty ID must be provisioned securely before the doctor profile flow can run.

## Actual API observations

The executed requests confirmed:

- `GET /` returned 200.
- `GET /api/v1/health` returned 200.
- Patient and doctor registration returned 201.
- Patient and doctor login returned 200 and saved JWTs.
- Missing and invalid authentication returned 401.
- Patient/doctor role access and wrong-role checks returned the expected 200/403 responses.
- User profile retrieval returned 200 with safe fields.
- Invalid login, duplicate registration, and doctor-profile validation cases returned expected 400/409 responses.
- Patient and doctor users were denied clinic creation with 403.
- No application-code defect was observed during the executed run.

## Files changed

- `package.json`
- `package-lock.json`
- `postman/CareConnect_API_Tests.postman_collection.json`
- `postman/CARECONNECT_POSTMAN_TEST_GUIDE.md`
- `postman/CARECONNECT_AUTOMATED_TEST_REPORT.md`

## Rerun commands

Start the API:

```powershell
node server.js
```

Run API tests:

```powershell
npm.cmd run test:api
```

Run the existing unit/integration test suite:

```powershell
npm.cmd test
```

## Dependency note

Newman was installed as a development dependency. Its installation reported transitive npm audit findings, including one critical finding. Those findings belong to the Newman dependency tree and were not automatically changed with `npm audit fix`.
