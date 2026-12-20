---
name: vibe-coding-security-audit
description: Performs a defensive, evidence-based security audit of an authorized web/app codebase (especially AI-generated or "vibe coded" apps) across 30 vulnerability categories, plans remediation, implements approved fixes, adds regression tests, and produces a structured report. Use before deploying to production, when asked to "audit", "harden", "secure" or "security review" an app, or when reviewing code from Cursor, Lovable, Bolt, Replit, Antigravity or similar tools.
---

# Vibe Coding Security Audit

## Purpose
AI coding tools produce working apps fast, but "it works" does not mean "it is secure." This skill drives a systematic, defensive audit of an application the user owns or is authorized to test, covering 30 common vulnerability classes, and ends with fixes, tests and an honest report.

## Scope and safety rules (always apply)
- Only audit code/environments the user owns or is explicitly authorized to test.
- Defensive work only: find and fix issues. Do not write working exploits or attack tooling against third-party systems.
- Never run destructive tests or load/DoS tests against production. Use local or staging.
- Never print, log or commit secret values. Refer to secrets by file/line and name only; recommend rotation for anything exposed.
- Do not fabricate findings. If a check can't be verified from the available code, mark it **Unverified**. If a category doesn't apply (e.g. no payments), mark it **Not Applicable**.
- Never claim untested features are secure.
- Do not change code until the user approves the remediation plan (Phase 3 gate).
- Fixes must not weaken authentication, hardcode secrets, or needlessly change existing UI/UX/business logic.

## Workflow

### Phase 1 – Architecture analysis
1. Map the stack: frontend, backend/API, database, auth provider, payments, AI/LLM integrations, file storage, real-time channels, third-party services, CI/CD, hosting.
2. Identify trust boundaries (browser ↔ API, API ↔ DB, API ↔ third parties, AI model ↔ tools).
3. List entry points: routes, endpoints, webhooks, WebSocket handlers, upload handlers, background jobs, admin panels.
4. Note which of the 30 categories are likely relevant vs. not applicable.

### Phase 2 – Vulnerability detection
For each applicable category (see catalogue below), search the code and config, then record a finding using the report format. Every finding needs evidence (file path, line, snippet or config). Rate severity:
- **Critical**: directly exploitable for data breach, account takeover, free goods or RCE (e.g. exposed secret key, auth bypass, fake payment).
- **High**: exploitable with modest effort or user interaction (IDOR, privilege escalation, SQLi, stored XSS).
- **Medium**: needs specific conditions or limited impact (CSRF on low-risk actions, weak CORS, missing headers).
- **Low**: hardening/defence-in-depth gaps.

### Phase 3 – Remediation plan (approval gate)
Present a prioritized plan (Critical → Low): what changes, which files, expected side effects, tests to add. **Stop and wait for user approval before editing code.**

### Phase 4 – Implementation
Apply approved fixes minimally and cleanly. Prefer framework-native protections over custom code. Keep secrets in server-side env/secret managers.

### Phase 5 – Security testing
Add regression tests for each fix (unauthorized access, cross-account access, boundary values, replay, injection payloads in a safe test harness). Run existing and new tests in local/staging only. Report pass/fail honestly.

### Phase 6 – Final report
Produce the report (format below) with findings, fixes, modified files, test results, remaining risks and deployment recommendations.

## Vulnerability catalogue (30 categories)
For each: **Risk**, **What to look for**, **Fix**, **Tests to add**.

### A. Access control and data isolation
**1. Broken Access Control**
- Risk: users reach restricted pages, APIs or admin features.
- Look for: routes protected only in frontend; endpoints missing auth middleware; admin routes guessable; "hidden" UI as the only control.
- Fix: enforce authN and authZ server-side on every endpoint; deny by default.
- Tests: unauthenticated and low-privilege requests to each protected endpoint return 401/403.

**2. IDOR / BOLA**
- Risk: changing an ID in a request exposes another user's data.
- Look for: endpoints taking userId/orderId/documentId without checking the record belongs to the caller; ownership taken from request body instead of session.
- Fix: object-level authorization on every read/write/delete; derive user from session/token.
- Tests: user A requesting/modifying user B's resources is denied.

**8. Privilege Escalation**
- Risk: ordinary users gain admin rights.
- Look for: role/isAdmin fields writable via signup or profile update; roles trusted from client or JWT claims the client can alter; unprotected admin endpoints.
- Fix: assign roles only in trusted server logic; strip privileged fields from input.
- Tests: attempts to self-assign roles fail.

**17. Row-Level Security (RLS) Bypass**
- Risk: weak DB policies expose other users' rows (Supabase/Postgres, Firebase rules).
- Look for: RLS disabled; `using (true)` policies; views and SECURITY DEFINER functions bypassing RLS; storage buckets public; service-role key used in client; permissive Firebase/Firestore rules.
- Fix: enable RLS on every table, write least-privilege policies, secure views/functions, keep service keys server-side.
- Tests: cross-user and cross-tenant read/write isolation.

**29. Mass Assignment**
- Risk: protected fields (role, balance, paymentStatus, ownerId) modified via extra request properties.
- Look for: `Model.create(req.body)`, `update(req.body)`, spread of request into DB objects.
- Fix: explicit field allowlists and strict request schemas (zod/joi/pydantic).
- Tests: extra/protected fields in payloads are ignored or rejected.

### B. Secrets and configuration
**3. Exposed API Keys**
- Risk: secret keys leak via frontend code, bundles, network calls, mobile app resources.
- Look for: keys in JS bundles, `NEXT_PUBLIC_`/`VITE_` variables holding secrets, hardcoded keys in source or APK/strings, keys in client network requests. Distinguish public identifiers (e.g. publishable keys, Firebase web config) from confidential secrets.
- Fix: move secrets to backend/proxy; restrict and scope public keys; rotate anything exposed.
- Tests: production build/bundle scan contains no secrets.

**13. Environment Variable Exposure**
- Risk: credentials leak via Git, logs, CI or build artifacts.
- Look for: committed `.env`, secrets in Git history, secrets echoed in logs/CI output, `.env` served publicly.
- Fix: `.gitignore`, secret scanning (gitleaks/trufflehog, GitHub secret scanning), secret manager, rotate compromised credentials (never display values).
- Tests: CI secret-scan step passes.

**30. Security Misconfiguration**
- Risk: debug mode, verbose errors, open admin endpoints, public buckets, missing headers.
- Look for: debug flags on in production, stack traces in responses, default credentials, public cloud storage, missing HSTS/CSP/X-Content-Type-Options/X-Frame-Options, HTTP allowed, overly broad DB/cloud IAM permissions.
- Fix: production hardening, enforce HTTPS, least privilege, generic error messages.
- Tests: error responses leak nothing; header checks pass.

**28. Dependency Vulnerabilities**
- Risk: known-vulnerable or malicious packages.
- Look for: `npm audit` / `pip-audit` / `osv-scanner` / Gradle dependency-check results; outdated or unmaintained packages; unused dependencies; lockfile missing.
- Fix: upgrade to patched versions, remove unused packages, commit lockfiles, enable Dependabot/Renovate.
- Tests: audit tooling in CI.

### C. Business logic and payments
**4. Price Manipulation**
- Look for: price/total/discount accepted from the client.
- Fix: compute prices, taxes, discounts and totals server-side from trusted data.
- Tests: tampered prices are ignored/rejected.

**5. Negative Quantity Exploit**
- Look for: unvalidated quantity, amount, refund fields (negative, zero, fractional, huge, NaN).
- Fix: server-side validation (positive integers within limits) plus DB CHECK constraints.
- Tests: boundary values (-1, 0, 1, max, max+1, decimals, strings).

**6. Fake Payment**
- Look for: order marked paid from client redirect/callback; unverified webhooks; amount/currency not compared.
- Fix: verify payment with the provider server-side; validate webhook signatures, amount, currency and order ID; idempotency keys; fulfil only after confirmation.
- Tests: forged webhook, replayed webhook, mismatched amount all fail.

**7. Coupon & Reward Abuse**
- Look for: check-then-update race conditions; no per-user limit; no expiry; reusable referral codes; self-referral.
- Fix: atomic DB transactions or unique constraints, redemption limits, expiry checks.
- Tests: concurrent redemption requests only succeed once.

### D. Authentication and sessions
**9. Authentication & OTP Bypass**
- Look for: unlimited OTP/login attempts, long-lived or reusable OTPs, OTP returned in API response, weak recovery flows, user enumeration.
- Fix: attempt limits and lockouts, short expiry, single-use codes, replay protection, uniform error messages.
- Tests: brute-force and replay attempts are blocked.

**15. JWT Vulnerabilities**
- Look for: `alg: none` accepted, algorithm confusion (HS/RS), signature not verified, missing exp/iss/aud checks, secrets weak or hardcoded, tokens in localStorage without need, no refresh rotation.
- Fix: explicit algorithm allowlist, verify signature and claims, strong key management, short-lived access tokens, rotating refresh tokens.
- Tests: forged, expired, wrong-audience and `none` tokens rejected.

**18. Predictable Security Tokens**
- Look for: `Math.random`, timestamps, sequential IDs, or user-derived values used for reset tokens, sessions, invite codes, verification codes.
- Fix: cryptographically secure generators (`crypto.randomBytes`, `secrets`, `SecureRandom`), sufficient entropy, expiry, hashed storage, single use.

**22. Insecure Session Management**
- Look for: cookies missing Secure/HttpOnly/SameSite, session ID not rotated after login or privilege change, no server-side invalidation on logout, excessive lifetime.
- Fix: secure cookie attributes, rotation, real logout invalidation, sensible expiry.

**23. OAuth / SSO Vulnerabilities**
- Look for: unvalidated redirect URIs, missing `state`/`nonce`, no PKCE for public clients, ID token issuer/audience/signature unchecked, unsafe account linking by unverified email.
- Fix: exact redirect URI allowlists, validate state/nonce/issuer/audience/signature, PKCE, link accounts only on verified identities.

**19. Cross-Site Request Forgery (CSRF)**
- Look for: cookie-authenticated state-changing endpoints without CSRF tokens; state changes via GET; SameSite=None without protection.
- Fix: CSRF tokens or double-submit, SameSite cookies, Origin/Referer validation, GET must be safe.

### E. Injection and untrusted input
**14. SQL / NoSQL Injection**
- Look for: string-concatenated queries, raw queries with user input, Mongo operators (`$ne`, `$where`) from unvalidated JSON, dynamic ORDER BY/column names.
- Fix: parameterized queries/safe ORM calls, schema validation, least-privilege DB user.
- Tests: injection payloads handled as plain data.

**11. Cross-Site Scripting (XSS)**
- Look for: `dangerouslySetInnerHTML`, `innerHTML`, `v-html`, unescaped templates, user HTML/markdown rendered unsanitized, reflected params, DOM sinks (`document.write`, `eval`).
- Fix: context-aware output encoding, sanitize HTML with a vetted library (DOMPurify), strict Content-Security-Policy.
- Tests: script/event-handler payloads render inert.

**27. Server-Side Template Injection (SSTI)**
- Look for: user input concatenated into template source (Jinja2, Handlebars, EJS, Pug, Twig, email templates).
- Fix: pass user content as data, never as template; enable autoescape; sandbox templates.

**24. Prototype Pollution**
- Look for: recursive merge/clone/set utilities handling `__proto__`, `constructor`, `prototype` keys; vulnerable lodash/merge versions.
- Fix: schema validation, safe merge, `Object.create(null)`/Map for dictionaries, block dangerous keys, update dependencies.

**25. Regular Expression DoS (ReDoS)**
- Look for: nested quantifiers/alternation overlap (`(a+)+`), unbounded user-supplied input to complex regex, user-supplied regex.
- Fix: bounded/linear patterns, input length limits, safe regex engines or timeouts.

**21. Server-Side Request Forgery (SSRF)**
- Look for: server fetching user-supplied URLs (webhooks, image proxy, URL import, link preview, PDF/screenshot generators).
- Fix: allowlist destinations, block private/loopback/link-local and cloud metadata ranges (e.g. 169.254.169.254) after DNS resolution, limit redirects and protocols.

**12. Malicious File Upload**
- Look for: trust in client MIME type/extension, uploads stored in web root or executable paths, user-controlled filenames (path traversal), no size limits, public buckets, SVG/HTML served inline.
- Fix: server-side signature/type/size validation, random filenames, isolated non-executable storage, access control, malware scanning where appropriate, `Content-Disposition: attachment` for untrusted types.

### F. Network, availability and real-time
**20. CORS Misconfiguration**
- Look for: `Access-Control-Allow-Origin: *` with credentials, reflected Origin, `null` origin allowed, regex allowlists that can be bypassed.
- Fix: explicit trusted-origin allowlist; restrict methods, headers and credentialed requests.

**16. Rate Limit Bypass & DoS**
- Look for: no rate limiting on login/OTP/search/AI endpoints; limits keyed on spoofable headers (`X-Forwarded-For`) without trusted proxy config; unbounded request body, pagination or concurrency; outdated HTTP/2 stack (check for relevant patches, e.g. Rapid Reset class issues).
- Fix: distributed (shared-store) rate limiting, trusted proxy config, body size caps, timeouts, concurrency and pagination limits, patched infrastructure.

**26. WebSocket Hijacking**
- Look for: no Origin check on handshake, unauthenticated connections, subscriptions to channels without authorization, no message validation or limits.
- Fix: validate Origin, authenticate on connect, authorize every channel/message, limit connections and message size/rate, expire sessions.

### G. AI features
**10. Prompt Injection**
- Look for: user or retrieved/external content (docs, web pages, emails) concatenated into instructions; AI tools with broad permissions (DB writes, email, payments, shell); model output trusted as authorization or executed unvalidated; secrets in system prompts.
- Fix: treat external content as untrusted data; least-privilege tool permissions; authorize actions independently of the model using the user's real permissions; validate structured outputs; require explicit user confirmation for sensitive actions; never put secrets in prompts.
- Tests: injected instructions in documents/inputs cannot trigger unauthorized tool calls or data disclosure.

## Report format
For each finding, output:

| Field | Content |
|---|---|
| Vulnerability | Name of the issue |
| Severity | Critical / High / Medium / Low |
| Affected File | Path and line number |
| Description | What the flaw is |
| Evidence | Code/config supporting it (never secret values) |
| Impact | Potential consequences |
| Recommended Fix | Proposed solution |
| Test Result | Verification and regression results |
| Status | Fixed / Pending / Not Applicable / Unverified |

The final report also includes: executive summary, category coverage table (all 30 categories with status), list of modified files, tests added/run with results, remaining risks, and deployment recommendations.

## Pre-deployment checklist
Confirm each item before recommending release; mark any unconfirmed item as open.
- [ ] All API endpoints have appropriate authorization
- [ ] Resource ownership is validated
- [ ] No confidential API keys are exposed
- [ ] Prices and payments are verified server-side
- [ ] Authentication and OTP systems are secured
- [ ] User inputs are validated on the backend
- [ ] Database queries are protected against injection
- [ ] File uploads are securely handled
- [ ] JWT and session security is implemented
- [ ] Rate limiting and resource protection are enabled
- [ ] Database access policies (RLS/rules) are verified
- [ ] AI tools have restricted permissions
- [ ] Dependencies are scanned for vulnerabilities
- [ ] Production configurations are hardened
- [ ] Security regression tests have passed

## Quick-start prompts
- Full audit: "Use the vibe-coding-security-audit skill on this repo. Start with Phase 1 and 2, then give me the remediation plan before changing anything."
- Single category: "Audit only IDOR/BOLA and Broken Access Control using the vibe-coding-security-audit skill."
- Pre-deploy gate: "Run the pre-deployment checklist from the vibe-coding-security-audit skill and tell me what blocks release."

## Behaviour notes for the AI assistant
- Prioritize breadth first (map all entry points), then depth on Critical/High categories.
- Prefer concrete evidence over generic advice; cite file and line.
- Keep fixes minimal and idiomatic to the project's framework.
- Be honest about limits: static review cannot prove absence of vulnerabilities; state what was and was not verified.
