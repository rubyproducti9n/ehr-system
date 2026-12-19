# Security Audit Report — My Aarogyam EHR

**Audit Type:** Read-Only Static Code & Configuration Audit  
**Target Directory:** `ehr-system/`  
**Date:** 2026-12-20  
**Scope:** Next.js App Router frontend, API routes (`src/app/api/**`), Firebase RTDB rules (`database.rules.json`), auth/session helpers (`src/lib/auth.ts`, `src/lib/devAccess.ts`, `src/hooks/useAuth.ts`, `src/middleware.ts`), `next.config.mjs`, `package.json`, and Python backend configuration (`backend/`).

---

## 1. Summary

**Overall Risk Posture: HIGH**

The application implements Firebase Authentication and server-side Firebase Admin token verification on several newly added routes (`/api/console/register-user`, `/api/hospitals/create`, `/api/medications/autocomplete`), and includes baseline security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`). However, there are **critical/high-severity risks** around:
1. Client-writable session cookie (`__session`) lacking `HttpOnly` and `Secure` flags, paired with middleware that only checks cookie presence rather than verifying the token.
2. Unauthenticated server API routes (`POST /api/admin/create-hospital-user` and several `/api/dev/*` routes) that do not verify Firebase ID tokens.
3. Broad Firebase RTDB rules on legacy nodes (`patients`, `providers`, `facilities`, `appointments`, `adtEvents`, `labResults`, `documents`, `encounters`, `hospitalCodes`, `settings`, `pendingHospitals`) allowing any authenticated user (or unauthenticated user on `pendingHospitals` write / `hospitalCodes` read) to read/write across tenants.
4. Verbose client-side logging of user UIDs, emails, roles, and DB snapshots in `useAuth.ts`.

### Findings by Severity
| Severity | Count |
|---|---|
| **Critical** | 1 |
| **High** | 3 |
| **Medium** | 4 |
| **Low** | 2 |
| **Informational** | 1 |
| **Total** | **11** |

---

## 2. Scope

### Files/Directories Reviewed
- `src/app/api/**` (all Next.js Route Handlers, including `admin/create-hospital-user`, `console/register-user`, `hospitals/create`, `medications/autocomplete`, `ner`, `search`, `system-info`, `dev/*`)
- `src/middleware.ts`
- `src/lib/auth.ts`, `src/lib/firebase-admin.ts`, `src/lib/devAccess.ts`, `src/lib/roles.ts`
- `src/hooks/useAuth.ts`
- `src/app/(auth)/login/page.tsx`, `src/app/(auth)/register-hospital/page.tsx`
- `src/app/(dashboard)/layout.tsx`, `src/app/(dashboard)/settings/page.tsx`, `src/app/(dashboard)/console/**`
- `src/components/layout/Header.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/layout/HospitalSwitcher.tsx`
- `database.rules.json`
- `next.config.mjs`, `package.json`, `.gitignore`, `.env.local` (existence/key names only; secret values not reproduced here)
- `backend/*.py` (env var loading via `Select-String`)

### Files Not Audited Line-by-Line
- `node_modules/` and `.next/` build artifacts (out of scope).
- Full Python ML engine internals (`backend/ocr_engine.py`, `backend/ner_engine.py`, `backend/transcription_engine.py`, `backend/embedding_engine.py`) — skipped for line-by-line review as they are local offline inference scripts; noted for manual review.

### Tech Stack Detected
- **Frontend/Full-stack:** Next.js 14.2.15 (App Router), React 18, TypeScript 5, Tailwind CSS, shadcn/ui, Zustand 5
- **Auth & DB:** Firebase Authentication, Firebase Realtime Database (RTDB), Firebase Admin SDK (`firebase-admin ^14.5.0`)
- **Utilities:** SheetJS (`xlsx ^0.18.5`)
- **Backend (Optional Local):** Python (FastAPI/server scripts, `python-dotenv`, Gemini OCR)
- **Hosting:** Vercel (evidenced by build/runtime logs and `FIREBASE_ADMIN_SERVICE_ACCOUNT` base64 config)

---

## 3. Findings (OWASP Top 10 Aligned)

### Explicit Checklist Summary
| Check | Status |
|---|---|
| Hardcoded secrets, API keys, credentials, tokens in source or config | **Found** (F-004 — `.env.local` present locally with base64 service account; whitelisted emails in `devAccess.ts`; not committed to git per `.gitignore`) |
| SQL/NoSQL queries built via string concatenation | **Not Found** (uses Firebase RTDB SDK `ref()`/`child()`) |
| User input reflected into HTML/JS without escaping (XSS) | **Not Found** (no `dangerouslySetInnerHTML`, `innerHTML`, or `document.write` found in `src/`) |
| Missing or weak authentication checks on API routes | **Found** (F-001) |
| Authorization checks missing on object access (IDOR) | **Found** (F-002) |
| Missing CSRF protection on state-changing requests | **Found** (F-006 — `SameSite=Lax` helps, no explicit CSRF token on cookie-based flows) |
| Insecure session/cookie config (missing `HttpOnly`, `Secure`, `SameSite`) | **Found** (F-003) |
| Missing input validation/sanitization | **Found** (F-007) |
| File upload handling | **Needs Manual Verification** (F-008 — client-side `xlsx` parsing; `backend/server.py` upload paths not audited line-by-line) |
| Missing rate limiting on auth/expensive routes | **Found** (F-009) |
| Verbose error messages / stack traces | **Found** (F-010) |
| Outdated or known-vulnerable dependencies | **Found** (F-005 — Next.js 14.2.15, `xlsx` 0.18.5, `firebase-admin` / `jose` override) |
| Missing or weak security headers (CSP, HSTS) | **Found** (F-011) |
| `eval()`, `exec()`, unsanitized deserialization | **Not Found** in `src/` |
| Secrets/private keys committed to version control history | **Needs Manual Verification** (`.env.local` is gitignored) |
| CORS configuration | **Not Found** (no wildcard CORS headers in `next.config.mjs`) |
| Logging of sensitive data (passwords, tokens, PII) | **Found** (F-010) |

---

### F-001 — Missing Authentication on `POST /api/admin/create-hospital-user`
- **Severity:** Critical
- **Category:** Broken Authentication / Broken Access Control (OWASP A01 / A07)
- **Confidence:** Confirmed
- **Location:** `src/app/api/admin/create-hospital-user/route.ts:4-74`
- **Description:** The route handler creates/updates Firebase Auth users and assigns `super_admin` roles in RTDB using the Firebase Admin SDK **without** verifying a caller's Firebase ID token or checking their role.
- **Evidence:**
  ```ts
  export async function POST(request: Request) {
    try {
      const { email, password, displayName, hospitalId, role } = await request.json()
      // No Authorization header or verifyIdToken check before adminAuth.createUser()
  ```
- **Impact:** Any unauthenticated attacker who knows a `hospitalId` can create a `super_admin` account for that hospital or overwrite an existing user's role in `/users/{uid}`.
- **Recommendation:** Require `Authorization: Bearer <idToken>`, verify it with `adminAuth.verifyIdToken(token)`, and restrict the caller to `isDeveloper(...)` or `super_admin` of the target `hospitalId` (mirroring `src/app/api/console/register-user/route.ts`).

---

### F-002 — Cross-Tenant Access / Overly Permissive Legacy RTDB Rules
- **Severity:** High
- **Category:** Broken Access Control / IDOR (OWASP A01)
- **Confidence:** Confirmed
- **Location:** `database.rules.json` (`patients`, `providers`, `facilities`, `appointments`, `adtEvents`, `labResults`, `documents`, `encounters`, `settings`, `hospitalCodes`, `pendingHospitals`)
- **Description:** Legacy RTDB nodes use `".read": "auth != null"` and `".write": "auth != null"` without scoping to `users/{uid}/hospitals/{hospitalId}`. `pendingHospitals` allows unauthenticated `".write": true`, and `hospitalCodes` allows unauthenticated `".read": true`.
- **Evidence:**
  ```json
  "patients": {
    ".read": "auth != null",
    ".write": "auth != null"
  }
  ```
- **Impact:** Any authenticated user from Hospital A can read or modify records in Hospital B if they know or guess record IDs. Unauthenticated users can spam `pendingHospitals`.
- **Recommendation:** Migrate legacy nodes to hospital-scoped paths (`hospitals/$hospitalId/...`) with membership checks matching the new rules (`/medications`, `/hospitalProfiles`, `/patientPrescriptions`), and protect `pendingHospitals` with App Check or a rate-limited server route.

---

### F-003 — Client-Writable `__session` Cookie Missing `HttpOnly` and `Secure` Flags
- **Severity:** High
- **Category:** Security Misconfiguration / Session Management (OWASP A05 / A07)
- **Confidence:** Confirmed
- **Location:** `src/lib/auth.ts:15-17`, `src/middleware.ts:8-20`
- **Description:** The `__session` cookie is set via `document.cookie` without `HttpOnly` or `Secure` flags, and `src/middleware.ts` only checks whether the cookie exists (not whether it is a valid JWT).
- **Evidence:**
  ```ts
  document.cookie = '__session=' + token + '; path=/; max-age=' + ...
  ```
- **Impact:** Any XSS payload could read the Firebase ID token from `document.cookie`. Setting any arbitrary non-empty `__session` cookie bypasses the Next.js middleware redirect (though Firebase Auth / RTDB rules still protect data).
- **Recommendation:** Mint `__session` server-side via Firebase Admin `createSessionCookie` with `HttpOnly; Secure; SameSite=Lax`, and verify it before trusting middleware-level auth.

---

### F-004 — Hardcoded Developer Email Whitelist & Local `.env.local`
- **Severity:** Medium
- **Category:** Broken Access Control / Sensitive Data Exposure (OWASP A01 / A02)
- **Confidence:** Confirmed
- **Location:** `src/lib/devAccess.ts:2-5`, `.env.local`
- **Description:** Two developer email addresses are hardcoded in source (`DEVELOPER_EMAILS`) and grant full Developer privileges regardless of RTDB `role`. Additionally, `.env.local` exists locally with a base64-encoded `FIREBASE_ADMIN_SERVICE_ACCOUNT` (properly ignored by `.gitignore`).
- **Evidence:**
  ```ts
  export const DEVELOPER_EMAILS: readonly string[] = [
    'om.lokhande34@gmail.com',
    'chivater@gmail.com',
  ] as const
  ```
- **Impact:** If either email account is compromised or reused, the attacker gains global Developer access across all hospitals.
- **Recommendation:** Move developer privileges exclusively to Firebase Auth custom claims or RTDB `users/{uid}/role === 'dev'`, and rotate the service account key if it was ever shared outside trusted environments.

---

### F-005 — Outdated / Vulnerable Dependencies (`next`, `xlsx`)
- **Severity:** High
- **Category:** Vulnerable and Outdated Components (OWASP A06)
- **Confidence:** Confirmed
- **Location:** `package.json`
- **Description:** `next` is `14.2.15` (outdated 14.2.x patch line with known advisories in older Next.js 14 releases) and `xlsx` is `^0.18.5` (SheetJS npm version has known prototype pollution / ReDoS advisories with no further npm patches).
- **Evidence:**
  ```json
  "xlsx": "^0.18.5"
  ```
- **Impact:** Parsing untrusted Excel/CSV uploads in `xlsx` or running an outdated Next.js server can expose clients/servers to DoS or known Next.js CVEs.
- **Recommendation:** Upgrade `next` to the latest patched 14.2.x (or 15.x) release, and either upgrade `xlsx` via the official SheetJS CDN tarball (`>=0.20.x`) or switch to a maintained parser like `exceljs`.

---

### F-006 — Missing Explicit CSRF Protection on API Routes
- **Severity:** Medium
- **Category:** Broken Access Control / CSRF (OWASP A01)
- **Confidence:** Likely
- **Location:** `src/app/api/**`
- **Description:** State-changing API routes that rely on `Authorization: Bearer <token>` are inherently resistant to CSRF, but any cookie-only or unauthenticated route lacks CSRF tokens.
- **Impact:** Low on Bearer-token routes; higher if any route later trusts cookies without `Origin` checks.
- **Recommendation:** Ensure all state-changing API routes require `Authorization: Bearer <token>` and validate the `Origin` header on cookie-authenticated endpoints.

---

### F-007 — Incomplete Server-Side Input Validation
- **Severity:** Medium
- **Category:** Injection / Improper Input Validation (OWASP A03)
- **Confidence:** Likely
- **Location:** `src/app/api/console/register-user/route.ts`, `src/app/api/hospitals/create/route.ts`
- **Description:** API routes check basic truthiness/length (`password.length < 6`), but lack strict schema validation (e.g., `zod`) for email format, phone format, field length caps, and URL validation on `logoUrl` / `signatureUrl` in `/hospitalProfiles`.
- **Impact:** Malformed data or oversized strings could pollute RTDB or render unexpected image/link URLs (e.g., `javascript:` if ever used in `href`, though currently only `img src` is used).
- **Recommendation:** Add `zod` schema validation on all API request bodies and validate image URLs to allow only `https://`.

---

### F-008 — File Upload & Parsing Safeguards
- **Severity:** Low
- **Category:** Security Misconfiguration / Input Validation (OWASP A05)
- **Confidence:** Needs Manual Verification
- **Location:** `src/app/(dashboard)/medications/page.tsx`, `backend/server.py`
- **Description:** Client-side medication import accepts `.xlsx`, `.xls`, `.csv` without an explicit file size limit or row-count cap before calling `XLSX.read(...)`.
- **Impact:** Very large spreadsheets could freeze the user's browser tab or trigger oversized RTDB multi-path updates.
- **Recommendation:** Enforce a file size cap (e.g., 5 MB) and batch RTDB writes in chunks of ~200–500 rows.

---

### F-009 — Missing Rate Limiting
- **Severity:** Medium
- **Category:** Identification and Authentication Failures (OWASP A07)
- **Confidence:** Confirmed
- **Location:** `src/app/api/console/register-user/route.ts`, `src/app/api/hospitals/create/route.ts`, `src/app/api/admin/create-hospital-user/route.ts`, `src/app/(auth)/register-hospital/page.tsx`
- **Description:** No rate limiting is configured on account creation, hospital creation, or public hospital registration submissions.
- **Impact:** Abuse can spam Firebase Auth / RTDB or incur unexpected cloud/API costs.
- **Recommendation:** Add Upstash Redis / Vercel Edge rate limiting (or Firebase App Check) on public and admin mutation endpoints.

---

### F-010 — Verbose Client-Side Console Logging of User Identity & Roles
- **Severity:** Low
- **Category:** Sensitive Data Exposure / Logging (OWASP A09)
- **Confidence:** Confirmed
- **Location:** `src/hooks/useAuth.ts:36-59`
- **Description:** `useAuth.ts` logs the logged-in user's UID, email, raw `users/{uid}` RTDB record, `hospitals` map, and resolved role to the browser console on every login/session init.
- **Evidence:**
  ```ts
  console.log(`[useAuth] Listening to user: ${firebaseUser.uid} (${firebaseUser.email})`)
  ```
- **Impact:** Exposes internal DB structure and PII in shared/logged browser environments.
- **Recommendation:** Gate debug logs behind `if (process.env.NODE_ENV === 'development')` or remove them entirely.

---

### F-011 — Missing `Content-Security-Policy` (CSP) and `Strict-Transport-Security` (HSTS) Headers
- **Severity:** Informational
- **Category:** Security Misconfiguration (OWASP A05)
- **Confidence:** Confirmed
- **Location:** `next.config.mjs:9-34`
- **Description:** `next.config.mjs` sets `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy`, but omits `Content-Security-Policy` and `Strict-Transport-Security`.
- **Impact:** Slightly weaker defense-in-depth against XSS and protocol downgrade attacks (Vercel serves HTTPS by default).
- **Recommendation:** Add `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` and a tailored `Content-Security-Policy` allowing Firebase/Vercel origins.

---

## 4. Dependency Audit

| Package | Current Version | Known Vulnerabilities | Recommended Version |
|---|---|---|---|
| `next` | `14.2.15` | Outdated 14.2.x line (multiple published advisories in older 14.2 releases; verify via `npm audit`) | Latest `14.2.x` patch or `15.x` |
| `xlsx` | `^0.18.5` | Known Prototype Pollution & ReDoS advisories in npm registry `0.18.x` | `>=0.20.x` (from SheetJS CDN) or `exceljs` |
| `firebase-admin` | `^14.5.0` | ESM/CJS runtime issue with `jose` on Node 20 (mitigated via `overrides.jose = "4.15.9"`) | Review periodically for native CJS/Node 22 support |
| `jose` (override) | `4.15.9` | Pinned for `jwks-rsa` CJS compatibility | Keep updated within `4.x` or migrate runtime to Node 22+ |

*(No outbound vulnerability DB call was executed; run `npm audit` locally after `npm install` for the exact live advisory list.)*

---

## 5. Configuration Review
- **Environment variables:** `.env.local` is present locally and properly excluded by `.gitignore`. `FIREBASE_ADMIN_SERVICE_ACCOUNT` is base64-encoded and decoded in `src/lib/firebase-admin.ts`.
- **Dev vs Production:** `useAuth.ts` leaves verbose debug logging active in production. `next.config.mjs` properly sets `poweredByHeader: false` and `serverComponentsExternalPackages: ['firebase-admin']`.

---

## 6. Prioritized Remediation Plan
1. **(Critical, Effort: Small)** Add Firebase ID token + role verification to `POST /api/admin/create-hospital-user` (F-001).
2. **(High, Effort: Large)** Scope legacy RTDB rules (`patients`, `providers`, `facilities`, `appointments`, etc.) by `hospitalId` and remove public write on `pendingHospitals` (F-002).
3. **(High, Effort: Medium)** Move `__session` cookie creation to a server route with `HttpOnly; Secure; SameSite=Lax` (F-003).
4. **(High, Effort: Medium)** Upgrade `next` and replace/upgrade `xlsx` (F-005).
5. **(Medium, Effort: Small)** Replace hardcoded `DEVELOPER_EMAILS` with custom claims / RTDB role checks (F-004).
6. **(Medium, Effort: Small)** Add `zod` validation on API routes and `https://` URL checks on profile images (F-007).
7. **(Medium, Effort: Medium)** Add rate limiting / Firebase App Check on registration and creation endpoints (F-009).
8. **(Low, Effort: Small)** Remove/gate `console.log` statements in `useAuth.ts` (F-010) and add file size/row batching limits to medication import (F-008).
9. **(Informational, Effort: Small)** Add `Strict-Transport-Security` and `Content-Security-Policy` headers in `next.config.mjs` (F-011).
