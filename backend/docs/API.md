# CareConnect API Reference

API base URL:

```text
http://127.0.0.1:5000/api/v1
```

The root liveness response is outside that prefix at
`http://127.0.0.1:5000/`.

All examples use fictional IDs and values. Responses shown are representative;
timestamps and MongoDB IDs vary.

## Authentication and authorization

Registration creates a `patient` by default. The public registration schema also
permits `doctor`; administrator accounts are provisioned separately. Registration
requires a phone number.

Authenticated requests use:

```http
Authorization: Bearer <JWT>
```

JSON endpoints accept `Content-Type: application/json`. The doctor photo
endpoint accepts `multipart/form-data` with a file part named `photo`. JSON
request bodies are limited to 100 KB; the photo endpoint separately limits the
image to 5 MiB. The server applies a 120-request-per-IP, per-minute database-
backed rate limit. Exceeding it returns `429`; an unavailable rate-limit store
returns `503`.

Roles are `patient`, `doctor`, and `admin`. Missing/invalid credentials return
`401`; an authenticated user with the wrong role returns `403`. Validation
failures generally return `400`; missing resources return `404`; invalid
workflow transitions or duplicates return `409`.

Most errors use `{message}`; validation responses may also include
`errors` keyed by field. An unmatched route returns
`404 {"message":"Route not found."}` and an unhandled server error returns
`500 {"message":"Internal server error."}`. Browser callers must configure
their origin in `CORS_ORIGINS`; native Android requests do not send a browser
Origin header.

## Health and authentication

| Method and path | Auth | Request | Success |
|---|---|---|---|
| `GET /` | Public | None | `200 {"message":"CareConnect API is running"}` |
| `GET /health` | Public | None | `200 {"status":"healthy"}` |
| `POST /auth/register` | Public | `{name,phone,email,password,role?}`. Name is trimmed and at least 2 chars; phone accepts 7–20 phone characters; password is at least 8 chars; role is `patient` or `doctor`. | `201 {message,user:{id,name,phone,email,role,createdAt}}` |
| `POST /auth/login` | Public | `{email,password}` | `200 {message,token,user:{id,name,email,role}}` |
| `GET /profile` | Any authenticated user | None | `200 {message,user:{id,role}}` |

Registration returns `409` for an existing email. Registration and login
validation errors return `400`. Login returns `401` for invalid credentials,
`403` for an inactive account, and `500` if `JWT_SECRET` is unavailable.
Login JWTs expire after one hour; this duration is fixed in the controller and
is not configurable by an environment variable.

## Patient profile

| Method and path | Role | Request | Success |
|---|---|---|---|
| `GET /users/me` | Any authenticated user | None | `200 {message,user:{id,name,email,role,isActive}}` |
| `PATCH /users/me` | Patient | `{name?,phone?,email?}` only | `200 {message,user:{id,name,phone,email,role,isActive}}` |

Unknown fields and protected fields such as role, password hash, account status,
IDs, and timestamps are rejected. Duplicate email returns `409`.

## Doctor discovery and profile

### Public discovery

| Method and path | Auth | Query | Success |
|---|---|---|---|
| `GET /doctors` | Public | `page`, `limit`, `name`, `specialtyId`, `specialty`, `clinicId`, `clinic`, `location`, `availability`, `minFee`, `maxFee`, `language`, `consultationType` | `200 {doctors:[... including optional photoUrl],pagination:{page,limit,total,totalPages}}` |
| `GET /doctors/:doctorId` | Public | Valid MongoDB doctor ID | `200 {doctor:{id,name,qualifications,registrationNumber,experience,consultationFee,languagesSpoken,consultationTypes,bio,photoUrl,isAvailable,specialties,clinics,reviewSummary}}` |
| `GET /doctors/:doctorId/slots` | Public | Valid doctor ID | `200 {doctorId,slots:[{date,startTime,endTime}]}` |

Only approved doctors with active user accounts are discoverable. Public
responses include `photoUrl` when set. Public relations include active
specialties and clinics. `reviewSummary` contains
`averageRating` and `reviewCount`; hidden reviews are excluded.
Invalid doctor IDs return `400`; unknown or undiscoverable doctors return
`404`; invalid search parameters return `400`.

### Doctor self-service

| Method and path | Role | Body | Success |
|---|---|---|---|
| `POST /doctors/profile` | Doctor | Required `specialtyIds[]`, `qualifications`, `registrationNumber`, `experience`, `consultationFee`, `clinicIds[]`, `languagesSpoken[]`, `consultationTypes[]`; optional `bio` | `201 {message,doctor:{...}}` |
| `GET /doctors/profile` | Doctor | None | `200 {message,doctor:{user details, specialties, clinics, profile fields, verificationStatus, optional photoUrl}}` |
| `PATCH /doctors/profile` | Doctor | Any permitted subset: `specialtyIds`, `clinicIds`, `qualifications`, `registrationNumber`, `experience`, `consultationFee`, `languagesSpoken`, `consultationTypes`, `bio`, `photoUrl`, `isAvailable` | `200 {message,doctor:{...}}` |
| `POST /doctors/profile/photo` | Doctor | Multipart file field `photo` (JPEG, PNG, or WebP; maximum 5 MiB) | `200 {message,doctor:{... including photoUrl}}` |

Photo upload checks the declared image MIME type and the file signature before
uploading to Cloudinary. It stores only the returned HTTPS `secure_url` in the
authenticated doctor's existing profile; no image binary is stored in
MongoDB. `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
`CLOUDINARY_API_SECRET` are required for this endpoint but are not required to
start the API. Upload errors include `400` for malformed multipart requests,
`401` for missing/invalid authentication, `403` for non-doctors, `404` when
the doctor profile is missing, `413` for a file over 5 MiB, `415` for an
unsupported or invalid image, `502` for a Cloudinary upload failure, and
`503` when Cloudinary is not configured.

IDs must be valid and unique within each array. Specialties must be active;
clinics must exist and not be explicitly inactive. `userId`, role,
verification status, approval data, and other administrative fields are not
editable. `photoUrl`, when provided, must be a valid HTTPS URL no longer than
2048 characters. It is returned by doctor profile, discovery, and admin doctor
responses; it is omitted for legacy profiles without a photo. `languagesSpoken`
accepts 1–10 non-empty unique strings, each up to
50 characters. `consultationTypes` accepts one or both of `in-person` and
`telemedicine`, without duplicates. Booking rejects a consultation type that
is not listed by the doctor. Legacy doctor records without these fields remain
readable and do not restrict consultation-type booking.

### Doctor availability

| Method and path | Role | Body | Success |
|---|---|---|---|
| `POST /doctors/availability` | Doctor | `{date,startTime,endTime,slotDuration,breaks?,status?}` | `201 {message,availability:{...}}` |
| `GET /doctors/availability` | Doctor | None | `200 {availabilities:[...]}` |
| `PATCH /doctors/availability/:availabilityId` | Doctor | Any permitted availability subset | `200 {message,availability:{...}}` |
| `DELETE /doctors/availability/:availabilityId` | Doctor | None | `204` |

Dates use `YYYY-MM-DD`; times use `HH:mm`; slot duration is 5–240 minutes.
Breaks must be inside working hours and must not overlap. Published
availability requires an approved doctor. Availability with booked appointments
cannot be deleted. Invalid IDs or bodies return `400`; missing profiles or
availability return `404`; duplicate dates return `409`; publishing as a
non-approved doctor returns `403`.

## Specialties

| Method and path | Role | Body/query | Success |
|---|---|---|---|
| `GET /specialties` | Public | None | `200 {message,specialties:[{id,name,description,active,...}]}`; active only |
| `GET /admin/specialties` | Admin | None | `200 {message,specialties:[...]}`; includes inactive |
| `POST /admin/specialties` | Admin | `{name,description?}` | `201 {message,specialty:{...}}` |
| `PATCH /admin/specialties/:specialtyId` | Admin | `{name?,description?}` | `200 {message,specialty:{...}}` |
| `PATCH /admin/specialties/:specialtyId/deactivate` | Admin | None | `200 {message,specialty:{...}}` |

Names are trimmed, length-limited, and unique. Invalid IDs or bodies return
`400`; duplicate names return `409`; missing specialties return `404`.

## Clinics

| Method and path | Role | Body/query | Success |
|---|---|---|---|
| `GET /clinics` | Public | None | `200 {message,clinics:[...]}`; active only |
| `GET /clinics/:clinicId` | Public | Valid clinic ID | `200 {message,clinic:{...}}` |
| `POST /clinics` | Admin | Required `name,address,city,postalCode`; optional coordinates, `contactPhone`, `contactEmail`, `openingHours` | `201 {message,clinic:{...}}` |
| `GET /admin/clinics` | Admin | None | `200 {message,clinics:[...]}`; includes inactive |
| `PATCH /admin/clinics/:clinicId` | Admin | Partial clinic fields | `200 {message,clinic:{...}}` |
| `PATCH /admin/clinics/:clinicId/deactivate` | Admin | None | `200 {message,clinic:{...}}` |

Supported update fields are `name`, `address`, `city`, `postalCode`,
`contactPhone`, `contactEmail`, `latitude`, `longitude`, and `openingHours`.
Coordinates are latitude `-90..90` and longitude `-180..180`. Contact phone
and email are validated; opening-hour times use `HH:mm`. Deactivation is soft
and preserves references and history. Invalid IDs or bodies return `400`;
missing clinics return `404`.

## Appointments

### Booking and history

| Method and path | Role | Body/query | Success |
|---|---|---|---|
| `POST /appointments` | Patient | `{doctorId,clinicId,slotStart,slotEnd,reason,consultationType}` where consultation type is `in-person` or `telemedicine` | `201 {message,appointment:{...}}` |
| `GET /appointments` | Patient, doctor, admin | `page`, `limit`, `status`, `date=YYYY-MM-DD`; admins may also use `doctorId`, `patientId`, `clinicId` | `200 {appointments:[...],pagination:{...}}` |
| `GET /appointments/:appointmentId` | Patient, doctor, admin | Valid appointment ID | `200 {appointment:{...}}` |
| `PATCH /appointments/:appointmentId/cancel` | Patient, doctor, admin | Optional `{reason}`; admin reason is required | `200 {message,appointment:{...}}` |
| `PATCH /appointments/:appointmentId/reschedule` | Patient | `{slotStart,slotEnd}` | `200 {message,appointment:{...}}` |
| `PATCH /appointments/:appointmentId/status` | Doctor | `{status}` only | `200 {message,appointment:{...}}` |

Patients see only their own appointments. Doctors see only appointments
assigned to their doctor profile. Admins can view system-wide records and use
the relationship filters.

Booking validates ownership/affiliation, approved doctor status, active clinic
status, published availability, slot duration/grid, breaks, clinic opening
hours, and future time. Legacy clinics without opening-hours data are not
blocked by the clinic-hours check. Invalid request data or IDs returns `400`;
missing doctors return `404`; unavailable, already-booked, or out-of-hours
slots return `409`. Appointment list/detail access is restricted to the
requesting patient's records, the requesting doctor's assigned records, or all
records for admins.

### Status transitions

Doctor status endpoint permits:

```text
REQUESTED        -> CONFIRMED, DECLINED
CONFIRMED        -> CHECKED_IN, NO_SHOW
CHECKED_IN       -> IN_CONSULTATION, NO_SHOW
IN_CONSULTATION  -> COMPLETED
```

Patient cancellation permits `REQUESTED` or `CONFIRMED` to `CANCELLED`.
Doctor cancellation permits `REQUESTED` to `DECLINED`. Patient rescheduling is
allowed from `REQUESTED` or `CONFIRMED`. Arbitrary status or protected-field
updates are rejected.

Status changes update Mongoose `updatedAt`. Reminder records are invalidated
when appointments leave reminder-eligible statuses. Rescheduling invalidates
and re-schedules reminders. Cancellation and status update validation errors
return `400`; missing or inaccessible appointments return `404`; disallowed
workflow transitions return `409`. Reminder invalidation failures are logged
and do not change the successful appointment response.

### Timezone

Appointment instants are normalized through the shared Luxon helper using
`Asia/Kolkata`. Calendar dates, weekdays, slot minutes, availability dates,
and clinic opening hours use that business timezone. API timestamps may be
sent with an offset (for example `+05:30`) or as an equivalent UTC instant.

Example booking:

```json
{
  "doctorId": "507f1f77bcf86cd799439011",
  "clinicId": "507f1f77bcf86cd799439012",
  "slotStart": "2099-01-02T09:00:00+05:30",
  "slotEnd": "2099-01-02T09:30:00+05:30",
  "reason": "Routine check-up",
  "consultationType": "in-person"
}
```

## Reviews and ratings

| Method and path | Role | Body/query | Success |
|---|---|---|---|
| `POST /reviews` | Patient | `{appointmentId,rating,comment?}`; rating is integer 1–5 | `201 {message,review:{...}}` |
| `GET /reviews/mine` | Patient | None | `200 {reviews:[...]}` |
| `GET /admin/reviews` | Admin | Optional `moderationStatus=pending|approved|rejected|visible|hidden` | `200 {reviews:[...]}` |
| `PATCH /admin/reviews/:reviewId/moderation` | Admin | `{moderationStatus:"approved"|"rejected"|"visible"|"hidden"}` | `200 {message,review:{...}}` |

The appointment must belong to the patient and be `COMPLETED`. The unique
appointment index prevents duplicates. Appointment, patient, and doctor IDs are
derived/controlled by the server; clients cannot set moderation or
administrative fields. Reviews are retained when hidden. Public doctor
responses expose only aggregate rating data. Invalid review bodies or IDs
return `400`; an ineligible or already-reviewed appointment returns `409`;
missing reviews return `404`.

New reviews are created with `moderationStatus:"pending"` and require an admin
decision. Admin approval sets `moderationStatus:"approved"`; rejection sets
`moderationStatus:"rejected"`. Only a review with `pending` status can be approved or rejected.
Legacy `visible` and `hidden` records remain supported for hide/show compatibility;
those legacy states can move only between `visible` and `hidden`.

Example approval:

```http
PATCH /api/v1/admin/reviews/507f1f77bcf86cd799439011/moderation
Authorization: Bearer <admin-token>
Content-Type: application/json

{"moderationStatus":"approved"}
```

Only `approved` reviews and legacy `visible` records contribute to public doctor
rating summaries. `pending`, `rejected`, and legacy `hidden` records do not.

## Notifications and reminders

| Method and path | Role | Query | Success |
|---|---|---|---|
| `GET /notifications` | Patient | `page`, `limit` | `200 {notifications:[...],pagination:{...}}` |

The service schedules 24-hour and 1-hour reminders for eligible future
appointments in `REQUESTED`, `CONFIRMED`, or `PAYMENT_PENDING` status. It
invalidates pending/processing reminders when an appointment is cancelled or
moved to a non-eligible status.

The current notification provider is an internal/provider abstraction. There is
no configured external delivery integration documented as production-ready;
delivery failures are tracked by the notification service. After database
startup, the in-process reminder worker polls due records (30 seconds by
default; configure `REMINDER_WORKER_INTERVAL_MS`, or disable with
`REMINDER_WORKER_ENABLED=false`). Claims are atomic, stale processing claims
are recoverable, and provider failures retry up to three attempts. Reminder
delivery uses the record ID as an idempotency key. Reminder scheduling,
processing, and delivery are internal service operations; no public endpoint
exists to trigger them. Invalid `page` or `limit` query values return `400`.

## Admin operations

### Doctor verification

| Method and path | Role | Body | Success |
|---|---|---|---|
| `GET /admin/doctors/pending` | Admin | None | `200 {doctors:[... including optional photoUrl]}` |
| `PATCH /admin/doctors/:doctorId/verification` | Admin | `{verificationStatus:"approved"|"rejected"}` | `200 {message,doctor:{... including optional photoUrl}}` |

### Admin schedule management

| Method and path | Role | Query/body | Success |
|---|---|---|---|
| `GET /admin/schedules` | Admin | Query: `page`, `limit`, `doctorId`, `date=YYYY-MM-DD`, `status=draft|published` | `200 {schedules:[...],pagination:{...}}` |
| `GET /admin/schedules/:availabilityId` | Admin | Valid availability ID | `200 {schedule:{...}}` |
| `PATCH /admin/schedules/:availabilityId` | Admin | Existing availability fields plus required `reason` | `200 {message,schedule:{...}}` |
| `DELETE /admin/schedules/:availabilityId` | Admin | `{reason}` required | `200 {message,schedule:{...}}` |

Schedule responses contain only doctor and schedule data; they do not expose
patient or appointment details. Administrators can update date, working times,
slot duration, breaks, and `draft`/`published` status. The `DELETE` operation
unpublishes the schedule by changing it to `draft` rather than hard-deleting
the record, preserving a reliable audit rollback path. Changes to date/time,
duration, or breaks are rejected when slot-reserving appointments exist on the
old or new schedule date; status-only changes remain available.
Schedule mutations require an audit reason and write internal
`AdminAuditLog` records. Audit failures trigger conditional rollback; if
rollback cannot be completed, the API reports an explicit inconsistent state.

### Admin appointment management

Admins use the appointment endpoints described above:

- `GET /appointments` for paginated system-wide history and filters.
- `GET /appointments/:appointmentId` for details.
- `PATCH /appointments/:appointmentId/cancel` for cancellation from
  `REQUESTED` or `CONFIRMED`; an admin cancellation reason is required.

Admin cancellations write an internal `AdminAuditLog` with the admin ID,
appointment ID, action, reason, before status, after status, and timestamps.
Audit persistence is attempted after the appointment update; on audit failure
the implementation conditionally rolls back only an unchanged cancellation,
matching both `CANCELLED` status and the post-update `updatedAt`. If rollback
succeeds, the API returns `500` stating that cancellation was not completed.
If rollback cannot be performed because the appointment changed concurrently
or rollback fails, the API returns `500` stating that appointment and audit
logging are inconsistent; it does not claim the action was fully audited.

### Dashboard

| Method and path | Role | Success |
|---|---|---|
| `GET /admin/dashboard` | Admin | `200 {dashboard:{totalPatients,activeDoctors,pendingDoctors,appointmentsByStatus,cancellationCount}}` |

Counts are computed with database count/aggregation queries. Revenue is not
returned because the current backend has no payment records or payment-status
model. Non-admin access is rejected by middleware with `401` or `403`; database
failures return `500`.

### Patient management

| Method and path | Role | Body/query | Success |
|---|---|---|---|
| `GET /admin/patients` | Admin | `page`, `limit`, `search` (name/email) | `200 {patients:[...],pagination:{...}}` |
| `GET /admin/patients/:patientId` | Admin | Valid patient ID | `200 {patient:{...},appointments:[...]}` |
| `PATCH /admin/patients/:patientId/status` | Admin | `{isActive:boolean,reason:string}` | `200 {message,patient:{...}}` |

Patient status changes preserve appointments and reviews and write an internal
audit log after the status update. If audit persistence fails, the implementation
conditionally restores the prior `isActive` value only when the patient has
not changed since the update; otherwise it returns an explicit inconsistency
error. Password hashes, tokens, and authentication fields are never returned.
Patient roles cannot be changed through these endpoints. Invalid IDs/bodies
return `400`; missing patients return `404`; unchanged or concurrently changed
accounts return `409`.

## Test-only role routes

These routes exist for authorization tests and are not business workflows:

| Method and path | Role |
|---|---|
| `GET /test/patient-area` | Patient |
| `GET /test/doctor-area` | Doctor |
| `GET /test/admin-area` | Admin |

## Postman/API tests

Existing files:

- `postman/CareConnect_API_Tests.postman_collection.json`
- `postman/CareConnect_Local.postman_environment.example.json` (safe template)
- `postman/CARECONNECT_POSTMAN_TEST_GUIDE.md`

Copy the safe environment template to the ignored local filename
`postman/CareConnect_Local.postman_environment.json`, then enter disposable
patient/doctor passwords and any locally provisioned admin credentials there.
The collection saves tokens and IDs to that local environment after successful
requests; never export those populated values. The collection covers health,
authentication, role checks, patient profile, clinic creation, doctor profile,
and admin schedule requests. Its Specialty and Appointment folders are
currently empty; it does not exercise every implemented route or the doctor
photo upload. Use this API reference for the complete route list.

The `npm.cmd run test:api` flow requires `NODE_ENV=test`, `MONGODB_URI`,
`TEST_MONGODB_URI`, and `TEST_DATABASE_NAME`; it starts the validated test
server, checks `GET /api/v1/health`, then launches Newman. The runner does not
delete the data it creates.

Use `mongodb://127.0.0.1:27017/careconnect_test` for `TEST_MONGODB_URI` and
`careconnect_test` for `TEST_DATABASE_NAME`. The test configuration rejects the
primary database name (`careconnect`). The collection contains mutating requests
and has no automatic cleanup, so records may accumulate in the test database.
Do not use the normal `careconnect` database for API testing.

## Current limitations

- No payment model or payment-status integration exists; revenue metrics and
  payment workflows are unavailable.
- No external notification delivery provider is configured as a production
  integration.
- There is no public audit-log endpoint; audit records are internal.
- Review administration supports visibility moderation, not hard deletion.
- Legacy clinics without an `active` field are treated as active for compatibility.
- API tests do not automatically clean up created records.
- `package.json` does not declare a Node.js `engines` constraint; use an LTS
  release as described in the setup README.
