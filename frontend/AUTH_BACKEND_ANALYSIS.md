# Authentication Backend Analysis

## API origin and authentication

The Express app mounts authentication at `/api/v1/auth`; the endpoint paths are
`POST /api/v1/auth/register` and `POST /api/v1/auth/login`. The API listens on
port 5000. Android emulators must reach the Windows host through
`http://10.0.2.2:5000/api/v1`; physical devices need the host machine's LAN
address. The client should keep this origin configurable.

Authenticated API calls use `Authorization: Bearer <JWT>`. Login signs a JWT
with the account ID and role as claims and an expiration of one hour. Protected
requests verify the signature/expiry and re-check that the user exists and is
active; invalid or expired tokens return `401`.

The authenticated `GET /api/v1/profile` endpoint returns
`200 {message,user:{id,role}}`. The existing authenticated
`GET /api/v1/users/me` endpoint returns the current user's `id`, `name`, `email`,
`phone` (when present), `role`, and `isActive`. The mobile app uses `/users/me`
to restore the account details shown after login. Protected endpoints require
the bearer token; missing or invalid credentials return `401`.

## Registration

Request JSON:

```json
{
  "name": "Jane Doe",
  "phone": "+919876543210",
  "email": "jane@example.com",
  "password": "at-least-8-characters",
  "role": "patient"
}
```

`name`, `phone`, `email`, and `password` are required. `role` is optional and
defaults to `patient`; public registration accepts only `patient` or `doctor`.
Name is trimmed and at least 2 characters. Phone is trimmed, 7–20 characters,
and must match `^[+]?[0-9\s().-]+$`. Email is trimmed, validated, and
lowercased. Password is at least 8 characters; no additional complexity rule
is imposed by this contract. The client should send only these fields and must
not send confirmation password.

Success is HTTP `201`:

```json
{
  "message": "User registered successfully.",
  "user": {
    "id": "<user-id>",
    "name": "Jane Doe",
    "phone": "+919876543210",
    "email": "jane@example.com",
    "role": "patient",
    "createdAt": "<timestamp>"
  }
}
```

Validation errors return `400` with `{ "message": "Registration data is
invalid.", "errors": { "<field>": ["..."] } }`. Duplicate email returns `409`
with `{ "message": "Email is already registered." }`. Other registration
failures return `500` with `{ "message": "Unable to register user." }`.

Doctor registration creates a doctor-role user only; it does not create a
doctor profile. A signed-in doctor must separately call
`POST /api/v1/doctors/profile` with an access token and the required
`specialtyIds`, `qualifications`, `registrationNumber`, `experience`,
`consultationFee`, `clinicIds`, `languagesSpoken`, and `consultationTypes`
fields (optional `bio`). The backend sets the profile's verification status to
`pending`; admin approval is required before public discovery/availability
publishing. Phase 1 should explain this dependency and must not invent or
submit profile data without the required specialty and clinic selections.

## Login

Request JSON is exactly `{ "email": "...", "password": "..." }`. Email is
trimmed, validated, and lowercased; password must be non-empty.

Success is HTTP `200`:

```json
{
  "message": "Login successful.",
  "token": "<jwt>",
  "user": {
    "id": "<user-id>",
    "name": "Jane Doe",
    "email": "jane@example.com",
    "role": "patient"
  }
}
```

Validation errors return `400` with
`{ "message": "Login data is invalid.", "errors": { "<field>": ["..."] } }`.
Invalid email/password returns `401` with
`{ "message": "Invalid email or password." }`. Inactive users return `403`
with `{ "message": "User account is inactive." }`. Server/JWT configuration
failures return `500` with `{ "message": "Unable to log in." }`.

## Administrator provisioning

Public registration rejects the `admin` role. The existing
`backend/scripts/createAdmin.js` provisioning process reads `ADMIN_EMAIL`,
`ADMIN_PHONE`, and `ADMIN_PASSWORD` from the backend environment, validates
them, and provisions a single administrator account. Admin access uses the
same login endpoint; the returned `user.role` determines the destination.
Run the existing process with `npm run seed:admin` from `backend/` after
configuring those server-side environment variables.
Never put provisioning credentials in the mobile client.
