# CareConnect Mobile

The CareConnect frontend is an Expo/React Native application for patient,
doctor, and administrator workflows. It uses TypeScript, React Navigation,
Axios, Expo Image Picker, and Expo Secure Store.

## Requirements

Use Node.js 22.13+ in the 22.x line or 24.3+ in the 24.x line; Node 24 LTS is
recommended for the current Expo/React Native dependencies. Install npm with
Node.js. Android development also requires Android Studio, Android SDK platform
tools, and a running emulator or USB-connected device.

## Install

From PowerShell in the repository root:

```powershell
Set-Location .\frontend
npm.cmd install
Copy-Item .env.example .env
```

## Environment and API address

The only frontend environment variable is `EXPO_PUBLIC_API_URL`. It is
optional; the app defaults to `http://10.0.2.2:5000/api/v1` on Android and
`http://localhost:5000/api/v1` on other platforms. Since `EXPO_PUBLIC_*` values
are embedded in the client bundle, never put passwords, tokens, database
credentials, JWT secrets, or Cloudinary secrets in this file.

Set the URL in `frontend/.env` for the target device:

| Target | Example value |
|---|---|
| Android emulator on the development computer | `http://10.0.2.2:5000/api/v1` |
| Web browser on the development computer | `http://localhost:5000/api/v1` |
| Physical Android over Wi-Fi | `http://<computer-LAN-IP>:5000/api/v1` |
| Physical Android over USB | `http://127.0.0.1:5000/api/v1` after `adb reverse tcp:5000 tcp:5000` |

For Wi-Fi testing, the phone and computer must be able to reach each other and
the computer firewall must allow the backend port. Restart Expo after changing
the environment so the new public URL is bundled.

For browser testing, set backend `CORS_ORIGINS` to the exact web origin used by
Expo. Native Android requests do not use browser CORS.

## Start the application

Start the backend separately; see [../backend/README.md](../backend/README.md).
Then start Expo from `frontend\`:

```powershell
npm.cmd start
```

Build and launch the Android app with the local SDK:

```powershell
npm.cmd run android
```

Run the web version, where supported by the installed Expo dependencies:

```powershell
npm.cmd run web
```

On web, secure-store persistence is not available; the session token is held in
memory and a page reload requires signing in again.

## Doctor profile photos

Doctors choose an image from the gallery or camera and preview it before saving.
The app sends the local picker asset to the authenticated backend as multipart
field `photo`; it does not upload directly to Cloudinary. The backend accepts
JPEG, PNG, or WebP up to 5 MiB, uploads to Cloudinary, and saves the returned
`photoUrl` in the doctor's MongoDB profile.

Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
`CLOUDINARY_API_SECRET` only in `backend/.env`. They are required for photo
uploads but not for backend startup. The frontend has no Cloudinary
environment variables. See [../backend/docs/API.md](../backend/docs/API.md)
for the endpoint and error responses.

## Tests and Android export

Run commands from `frontend\`:

```powershell
npm.cmd test
npm.cmd run typecheck
npx.cmd expo export --platform android
```

`npm.cmd run android` builds/launches a native debug app and requires an
emulator/device and Android SDK. `expo export --platform android` produces a
JavaScript bundle export under `dist`; it is not an APK or store-ready build.

## Troubleshooting

- **Cannot reach the API:** verify `node server.js` is running and
  `GET /api/v1/health` succeeds. Use `10.0.2.2` from the Android emulator,
  not `localhost`.
- **Physical device cannot connect:** use a reachable computer LAN IP, check
  both devices are on a network that permits peer connections, and allow the
  backend port through the firewall. Alternatively use `adb reverse`.
- **Browser request blocked:** add the exact browser origin to backend
  `CORS_ORIGINS`, then restart the backend.
- **Photo upload is not configured:** set the three Cloudinary variables in
  `backend/.env` and restart the API. Never put these credentials in frontend
  configuration.
- **Photo upload fails:** check the backend response; the endpoint accepts
  JPEG, PNG, or WebP up to 5 MiB. Confirm the selected image is readable and
  the doctor's bearer token is valid.
- **Metro cache or stale environment:** restart Expo with
  `npx.cmd expo start --clear`.

## Android release security note

The current local `frontend/android` main manifest enables cleartext HTTP, and
its release signing configuration uses the debug keystore. The earlier claim
that a `CARECONNECT_ALLOW_CLEARTEXT` setting disables release cleartext is not
implemented in the current Android configuration. Do not ship a release build
with these settings: configure HTTPS and a dedicated, securely managed release
signing key first. The current Android native directory is ignored/generated
in this workspace, so review the configuration after Expo prebuild as well.

API contracts and backend setup are documented in
[../backend/docs/API.md](../backend/docs/API.md) and
[../backend/README.md](../backend/README.md).
