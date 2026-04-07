# viewer-backend

Express/Node.js REST API backing the **OHIF Dental Viewer**. Handles user authentication, viewer-state persistence, and dental measurement storage.

## Tech stack

| Layer | Package |
|---|---|
| Framework | Express 4 |
| Database | MongoDB via Mongoose 8 |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| Security | Helmet, CORS, express-rate-limit |
| Validation | express-validator |
| API Docs | Swagger UI (swagger-jsdoc + swagger-ui-express) |

## Requirements

- Node.js >= 18
- MongoDB Atlas cluster (or local instance)

## Getting started

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env — see Environment variables below

# 3. Start (development, auto-restarts on change)
npm run dev

# 4. Start (production)
npm start
```

The server starts on `http://localhost:3001` by default.

## Environment variables

Copy `.env.example` to `.env` and fill in the values:

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Port the server listens on |
| `MONGODB_URI` | — | MongoDB connection string |
| `JWT_SECRET` | — | Secret used to sign JWTs — generate with `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `8h` | Access token lifetime |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Refresh token lifetime |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated list of allowed origins |
| `BCRYPT_ROUNDS` | `12` | bcrypt cost factor (10–12 is typical) |

## API reference

Interactive docs are served at **`/api/docs`** (Swagger UI) and the raw OpenAPI JSON is at **`/api/docs.json`** (importable into Postman / Insomnia).

### Auth — `/api/auth`

Rate-limited to **20 requests per 15 minutes**.

| Method | Path | Auth required | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | No | Create a new account — returns access + refresh tokens |
| `POST` | `/api/auth/login` | No | Login — returns access + refresh tokens |
| `POST` | `/api/auth/refresh` | No | Exchange a refresh token for a new token pair |
| `POST` | `/api/auth/logout` | Yes | Revoke the current refresh token |
| `GET` | `/api/auth/me` | Yes | Return the currently authenticated user |

**Register / Login request body**

```json
{ "username": "alice", "email": "alice@example.com", "password": "s3cr3t!!" }
```

**Token response**

```json
{
  "accessToken": "eyJhbGci...",
  "refreshToken": "eyJhbGci...",
  "user": { "_id": "...", "username": "alice", "role": "user" }
}
```

All protected routes require the header:

```
Authorization: Bearer <accessToken>
```

### Viewer state — `/api/state`

All endpoints require authentication. Rate-limited to **200 requests per minute**.

Stores arbitrary viewer UI state (window level, layout, active tool, etc.) keyed by user + DICOM Study Instance UID.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/state/:studyUID` | Retrieve saved state (returns `{}` if none) |
| `PUT` | `/api/state/:studyUID` | Upsert state — body: `{ "state": { ... } }` |
| `DELETE` | `/api/state/:studyUID` | Clear saved state |

### Measurements — `/api/measurements`

All endpoints require authentication. Rate-limited to **200 requests per minute**.

Stores dental measurements (lengths, angles, etc.) keyed by user + study UID + `annotationUID`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/measurements/:studyUID` | List all measurements for a study |
| `POST` | `/api/measurements/:studyUID` | Upsert a single measurement (idempotent on `annotationUID`) |
| `POST` | `/api/measurements/:studyUID/bulk` | Replace the full measurement set for a study atomically |
| `GET` | `/api/measurements/:studyUID/export` | Download measurements as a JSON file |
| `DELETE` | `/api/measurements/:studyUID/:annotationUID` | Delete a single measurement |
| `DELETE` | `/api/measurements/:studyUID` | Delete all measurements for a study |

**Single measurement body**

```json
{
  "annotationUID": "cs-ann-uuid-1234",
  "label": "PA length",
  "toolName": "Length",
  "value": { "value": 21.4, "unit": "mm" }
}
```

### Health check

```
GET /health  →  { "status": "ok", "timestamp": "..." }
```

## Project structure

```
src/
  server.js          # App entry point — middleware, routes, startup
  swagger.js         # OpenAPI spec config
  db/
    connection.js    # Mongoose connect helper
  middleware/
    auth.js          # requireAuth — JWT verification
    validate.js      # handleValidation — express-validator error handler
  models/
    User.js
    RefreshToken.js
    ViewerState.js
    Measurement.js
  routes/
    auth.js          # /api/auth/*
    state.js         # /api/state/*
    measurements.js  # /api/measurements/*
  utils/
    jwt.js           # signAccessToken, signRefreshToken, verifyToken
```
