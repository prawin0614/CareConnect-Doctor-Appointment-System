# CareConnect Postman Test Guide

This guide covers the endpoints implemented in the current backend. It does not claim that Postman requests have been executed.

Automated execution is available with Newman:

```powershell
npm.cmd run test:api
```

See [CARECONNECT_AUTOMATED_TEST_REPORT.md](./CARECONNECT_AUTOMATED_TEST_REPORT.md) for an earlier execution record. Admin- and specialty-dependent requests are skipped when their required variables are empty; check the current test-run output for the latest result.

## 1. Start the backend

From `backend\`, ensure MongoDB Community is running and `.env` uses
`MONGODB_URI=mongodb://127.0.0.1:27017/careconnect`. Then run:

```powershell
node server.js
```

The server loads `.env`, connects to local MongoDB, and listens on port `5000`.
Do not copy `.env` values into Postman or commit them.

## 2. Select the Postman environment

Import:

- `CareConnect_API_Tests.postman_collection.json`
- `CareConnect_Local.postman_environment.example.json`

Select **CareConnect Local (Template)**. Before running registration, enter
disposable values for `patientPassword` and `doctorPassword` in the local
Postman environment. Keep the token and ID variables empty initially; the
collection saves them after successful requests. Do not export the populated
environment or commit it.

For Newman, copy the template to the local path expected by the runner:

```powershell
Copy-Item .\postman\CareConnect_Local.postman_environment.example.json .\postman\CareConnect_Local.postman_environment.json
```

That local filename is ignored by Git. Add local test passwords and any
authorized admin credentials to it. The collection does not configure the
backend database or Cloudinary credentials.

## 3. Execution sequence

Run requests in this order:

1. `GET /`
2. `GET /api/v1/health`
3. `Register patient`
4. `Register doctor`
5. `Login patient and save token`
6. `Login doctor and save token`
7. Obtain an admin account through the existing secure provisioning process. Registration deliberately rejects `admin`; do not attempt to create one through the public registration endpoint.
8. Run `Admin login (requires existing admin account)` after setting `adminEmail` and `adminPassword` locally.
9. Run the patient/doctor profile and role checks.
10. Run `Admin creates clinic`; this saves `clinicId`.
11. Create an active specialty with `POST /api/v1/admin/specialties` using an admin token, or use an existing active specialty ID. The current collection's Specialty management folder is empty; issue the request manually and set `specialtyId` in the local environment.
12. Run `Doctor creates profile`; this saves `doctorProfileId`.
13. Run the negative Doctor profile requests and duplicate profile request.

The collection has 48 request items focused on server health, authentication,
role checks, patient profile, clinic creation, doctor profile, and admin
schedules. The Specialty management and Appointment workflow follow-up folders
are empty. Discovery, availability, appointment, review, notification,
administrative patient/doctor management, and doctor photo endpoints are not
covered by this collection; see [../docs/API.md](../docs/API.md) for all
implemented routes.

## 4. Implemented endpoint checklist

### 4.1 Server and health

| Test | Method | URL | Auth | Expected |
|---|---|---|---|---|
| 1 | GET | `{{baseUrl}}/` | None | 200; `message` is `CareConnect API is running` |
| 2 | GET | `{{baseUrl}}/api/v1/health` | None | 200; `status` is `healthy` |

### 4.2 Authentication

Registration uses Zod validation: name is at least 2 characters, phone is required and validated, email must be valid, password at least 8 characters, and role only `patient` or `doctor`.

| Test | Method | URL | Auth | Expected |
|---|---|---|---|---|
| 3 | POST | `/api/v1/auth/register` | None | 201; safe user object; saves `patientId` |
| 4 | POST | `/api/v1/auth/register` | None | 201; safe user object; saves `doctorUserId` |
| 5 | POST | `/api/v1/auth/login` | None | 200; saves `patientToken` |
| 6 | POST | `/api/v1/auth/login` | None | 200; saves `doctorToken` |
| 7 | POST | `/api/v1/auth/login` | None | 200 only for an existing admin; otherwise do not treat as provisioning |
| 8 | POST | `/api/v1/auth/login` | None | 400 for missing fields |
| 9 | POST | `/api/v1/auth/login` | None | 400 for invalid email |
| 10 | POST | `/api/v1/auth/login` | None | 401 for incorrect password |
| 11 | POST | `/api/v1/auth/register` | None | 409 for duplicate email |
| 12 | POST | `/api/v1/auth/register` | None | 400 for invalid role |
| 13 | GET | `/api/v1/users/me` | No token | 401 |
| 14 | GET | `/api/v1/users/me` | `Bearer invalid-token` | 401 |
| 15 | GET | `/api/v1/users/me` | Expired local test token | 401 |

Successful login returns `message`, `token`, and safe `user` fields. Passwords and password hashes must never appear.

### 4.3 Authorization and roles

Role-test routes are development verification routes:

| Test | Method | URL | Auth | Expected |
|---|---|---|---|---|
| 16 | GET | `/api/v1/test/patient-area` | patient token | 200 |
| 17 | GET | `/api/v1/test/doctor-area` | doctor token | 200 |
| 18 | GET | `/api/v1/test/admin-area` | admin token | 200 |
| 19 | GET | `/api/v1/test/doctor-area` | patient token | 403 |
| 20 | GET | `/api/v1/test/patient-area` | doctor token | 403 |
| 21 | GET | `/api/v1/test/patient-area` | None | 401 |
| 22 | GET | `/api/v1/test/admin-area` | invalid token | 401 |

Admin requests require an admin token that was provisioned securely; no real token belongs in this guide or collection.

### 4.4 User profile

| Test | Method | URL | Auth | Expected |
|---|---|---|---|---|
| 23 | GET | `{{baseUrl}}/api/v1/users/me` | patient token | 200; ID, name, email, role, `isActive` |
| 24 | GET | same | None | 401 |
| 25 | GET | same | invalid token | 401 |

The implementation queries by the verified JWT ID and returns 404 if the user no longer exists. To test 404 safely, use a locally signed token with a valid ObjectId that is not present in the database; never use a real user's token or ID in shared artifacts.

### 4.5 Specialty

Public specialties are available at `GET /api/v1/specialties`. Administrators can
list, create, update, and deactivate specialties under
`/api/v1/admin/specialties`. Use an isolated test database and save the created
specialty ID before running doctor-profile tests.

### 4.6 Clinic management

`POST /api/v1/clinics` requires `Authorization: Bearer {{adminToken}}`.

Valid body:

```json
{
  "name": "Postman Clinic",
  "address": "12 Main Street",
  "city": "Chennai",
  "postalCode": "600001",
  "latitude": 13.0827,
  "longitude": 80.2707,
  "openingHours": {
    "monday": {
      "open": "09:00",
      "close": "17:00"
    }
  }
}
```

| Test | Method | Auth | Expected |
|---|---|---|---|
| 26 | POST `/api/v1/clinics` | admin | 201; saves `clinicId` |
| 27 | POST `/api/v1/clinics` | patient | 403 |
| 28 | POST `/api/v1/clinics` | doctor | 403 |
| 29 | POST `/api/v1/clinics` | none | 401 |
| 30 | POST `/api/v1/clinics` | admin | 400 for missing/blank required fields |
| 31 | POST `/api/v1/clinics` | admin | 400 for latitude outside -90..90 or longitude outside -180..180 |
| 32 | POST `/api/v1/clinics` | admin | 400 for opening times not matching `HH:mm` |

The response contains the generated clinic ID, location fields, opening hours, and `createdAt`. Verify the created document in the local `careconnect` database only through an authorized database tool.

### 4.7 Doctor profile

`POST /api/v1/doctors/profile` requires `Authorization: Bearer {{doctorToken}}`.

Valid body:

```json
{
  "specialtyIds": ["{{specialtyId}}"],
  "qualifications": "MD Cardiology",
  "registrationNumber": "MED-123456",
  "experience": 12,
  "consultationFee": 1500,
  "clinicIds": ["{{clinicId}}"],
  "languagesSpoken": ["English"],
  "consultationTypes": ["in-person"],
  "bio": "Experienced cardiologist."
}
```

| Test | Method | Auth | Expected |
|---|---|---|---|
| 33 | POST `/api/v1/doctors/profile` | doctor | 201; saves `doctorProfileId`; status is `pending` |
| 34 | POST same | patient | 403 |
| 35 | POST same | none | 401 |
| 36 | POST same | invalid token | 401 |
| 37 | POST same | doctor | 400 when `specialtyIds` is missing |
| 38 | POST same | doctor | 400 when `clinicIds` is missing |
| 39 | POST same | doctor | 400 for malformed ObjectIds |
| 40 | POST same | doctor | 400 for duplicate specialty IDs |
| 41 | POST same | doctor | 400 for duplicate clinic IDs |
| 42 | POST same | doctor | 400 for missing qualifications/registration/experience/fee |
| 43 | POST same | doctor | 400 for negative or out-of-range experience/fee |
| 44 | POST same | doctor | 400 when body includes `userId` or `verificationStatus` |
| 45 | POST same | doctor | 400 when a specialty is missing or inactive |
| 46 | POST same | doctor | 400 when a clinic does not exist |
| 47 | POST same | same doctor token | 409 for duplicate profile |

The controller always takes `userId` from the verified JWT and forces `verificationStatus` to `pending`. It checks specialty and clinic existence before creation.

### 4.8 Doctor profile photo upload

This route is not currently included in the Postman collection. Configure
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in
the backend's private `.env`, then restart the API. These are server-only
credentials and must not be added to Postman or frontend environment files.

Create a request with:

| Setting | Value |
|---|---|
| Method and URL | `POST {{baseUrl}}/api/v1/doctors/profile/photo` |
| Authorization | Bearer token using `{{doctorToken}}` |
| Body | `form-data`, key `photo`, type **File** |
| File constraints | JPEG, PNG, or WebP; maximum 5 MiB |

A successful request returns the updated doctor profile with `photoUrl`; the
server persists that URL in MongoDB. The API returns `401`/`403` for
authentication/role failures, `413` for an oversized file, `415` for an
unsupported or invalid image, `502` for Cloudinary failure, and `503` if
Cloudinary is not configured.

## 5. Doctor discovery

These public endpoints do not require authentication:

- `GET /api/v1/doctors`
- `GET /api/v1/doctors/:doctorId`
- `GET /api/v1/doctors/:doctorId/slots`

List doctors with optional validated query parameters:

```text
GET /api/v1/doctors?name=Jane&specialty=Cardiology&clinic=Central&location=Chennai&page=1&limit=20
```

Only active doctor users with approved profiles are returned. Details include public profile, specialty, and clinic data; private user fields and verification state are omitted.

The slots endpoint returns only published availability for approved doctors. It generates complete slots from the configured working hours, removes slots overlapping breaks, and excludes elapsed slots and past dates. An approved doctor with no published availability returns an empty `slots` array.

## 6. Patient appointment booking

`POST /api/v1/appointments` requires a patient bearer token.

Example request:

```json
{
  "doctorId": "<approved-doctor-id>",
  "clinicId": "<doctor-clinic-id>",
  "slotStart": "2099-01-02T09:00:00.000Z",
  "slotEnd": "2099-01-02T09:30:00.000Z",
  "reason": "Annual checkup",
  "consultationType": "in-person"
}
```

The doctor must be approved and active, the clinic must belong to the doctor,
and the exact slot must be published, future, within working hours, and outside
breaks. The server derives the patient ID from the JWT, and the request schema rejects
client-supplied status fields.
Successful booking returns `201` with a `REQUESTED` appointment. A duplicate
active slot returns `409`. Appointment statuses are uppercase:
`REQUESTED`, `CONFIRMED`, `CHECKED_IN`, `IN_CONSULTATION`, `COMPLETED`,
`CANCELLED`, `RESCHEDULED`, `DECLINED`, `NO_SHOW`, and `PAYMENT_PENDING`.
`REQUESTED`, `CONFIRMED`, `CHECKED_IN`, `IN_CONSULTATION`, and
`PAYMENT_PENDING` reserve a slot. `RESCHEDULED` does not reserve the original
slot because the appointment has moved to another slot.

The appointment, cancellation, rescheduling, status, and review routes are
implemented. They require approved doctors, published availability, and
isolated test records, so they should be executed only after the setup workflow.

Availability management for doctors is implemented through authenticated `POST`, `GET`, `PATCH`, and `DELETE` routes under `/api/v1/doctors/availability`; booking is intentionally outside Task 31.

Admin schedule management is available under `/api/v1/admin/schedules`. Admin
listing supports `page`, `limit`, `doctorId`, `date`, and `status` filters.
Schedule updates and safe unpublishing require a non-empty audit `reason`.
The delete operation converts an unused schedule to `draft`; schedules with
active booked appointments cannot be changed or unpublished.

## 7. Local MongoDB verification

The Postman collection does not connect directly to MongoDB. After successful authorized API requests, verify records using the approved application/database tooling:

- Registration creates a `User` with a password hash, never a plaintext password.
- Clinic creation creates the submitted clinic fields and timestamps.
- Doctor profile creation uses the JWT user's `userId`, references existing active specialties and clinics, and stores `verificationStatus: "pending"`.

For automated API tests, use the separate `careconnect_test` database:

```powershell
$env:NODE_ENV = "test"
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017/careconnect_test"
$env:TEST_DATABASE_NAME = "careconnect_test"
npm.cmd run test:api
```

The test runner refuses to use the primary database. The collection has no
automatic cleanup, so its test data remains in `careconnect_test`.

Do not paste connection strings, secrets, passwords, password hashes, or bearer tokens into Postman artifacts, logs, screenshots, or source control.
