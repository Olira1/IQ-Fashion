# IQ-Fashion Backend and MySQL Implementation Plan

## 1. Goal and scope

Build a secure, maintainable backend for the existing IQ-Fashion website and Admin, Student, and System Admin portals using the existing Express API and a MySQL database.

The backend becomes the source of truth for accounts, authentication, training operations, payments, certificates, settings, and audit events. The React frontend will call the API instead of treating browser storage and the demo role picker as authoritative.

Keep the existing public landing page, registration experience, and chat experience. Preserve the portal paths under `/login` and the three role destinations:

- System Admin: `/login/system/dashboard`
- Admin: `/login/center/dashboard`
- Student: `/login/student/dashboard`

This plan records architecture and delivery steps. Implementation starts only after the plan is reviewed and accepted.

## 2. Current project baseline

- Frontend: React JavaScript and Vite in `Frontend/`.
- Backend: Express JavaScript in `Backend/`, currently exposing health, registration, and chat routes.
- Existing registration submits validated data and sends a Telegram notification. It does not currently retain an application record in a database.
- Existing portal data is seeded in frontend code and stored in browser local storage. The current sign-in is a demo role/account selector stored in session storage.
- No MySQL schema, database connection, account authentication, or backend role authorization exists yet.
- The project has deployment environment examples and a Vercel SPA rewrite. Database provisioning, API hosting, and secret configuration need to be explicitly set up for production.

## 3. Proposed architecture

### Backend layers

Keep the Express API and organize new code by responsibility:

1. **Routes** parse HTTP paths and methods.
2. **Middleware** handles authentication, role authorization, request validation, rate limits, and centralized errors.
3. **Controllers** translate HTTP requests and responses.
4. **Services** apply business rules and coordinate multi-step operations.
5. **Repositories** perform parameterized MySQL queries and transactions.
6. **Config and infrastructure** load environment variables and create the database pool, logging, and health checks.

Use a MySQL connection pool, parameterized queries, explicit transactions for related writes, and versioned migrations. Keep database credentials and provider keys in backend environment configuration only.

### API conventions

- Keep `/api/health`, `/api/register`, and `/chat` behavior compatible while adding versioned portal APIs under `/api/v1`.
- Return consistent JSON success and error envelopes with stable machine-readable codes.
- Validate request bodies, query parameters, IDs, pagination, and uploaded content at the API boundary.
- Use explicit pagination, filtering, and sorting for collection endpoints.
- Never return password hashes, secrets, internal stack traces, or unnecessary personal data.
- Use UTC timestamps in storage and transport. Localize dates in the frontend, including the requested Ethiopian-calendar display, without changing stored instants.

## 4. Identity, sessions, and roles

### Roles

- `system_admin`: platform-wide account, configuration, security, backup, and audit capabilities.
- `admin`: center-scoped students, programs, enrollment, completion, fees, certificates, verification, reports, and center settings.
- `student`: self-scoped profile, training, fees, and certificates.

Persist the renamed Admin role as `admin`. During demo-data migration, normalize legacy `fashion_admin` records to `admin`.

### Authentication design

- Replace demo role selection with email and password sign-in for provisioned accounts.
- Hash passwords using Argon2id (or bcrypt if deployment constraints require it); never store plaintext passwords.
- Use secure, HTTP-only, same-site cookies for sessions or refresh tokens. Require HTTPS in production. Prefer server-managed revocable sessions for this first version.
- Add sign-out, session expiry, credential reset/change flow, login throttling, and generic authentication failure responses.
- Do not allow a public registration request to create privileged portal accounts.
- Seed the first System Admin through a one-time CLI/bootstrap process with a password supplied securely at runtime, then disable or protect the bootstrap path.
- Enforce roles and data scope in Express on every protected request. Frontend route guards are a user-experience feature, not authorization.

## 5. MySQL data model

Use InnoDB, foreign keys, appropriate unique constraints, and indexes. Store primary keys consistently (UUID/CHAR(36) or binary UUID; choose one before migration). Store monetary amounts as integer minor units or fixed-precision decimal with a documented ETB convention; do not use floating-point.

### Core tables

- `users`: ID, normalized unique email, password hash, full name, phone, role, status, profile metadata, timestamps.
- `training_programs`: name, description, duration, fee, status, created/updated timestamps.
- `enrollments`: student, program, owning Admin/center, batch, start/expected completion dates, status, completion metadata.
- `fee_assignments`: enrollment, assigned amount, discount, reason, creating actor, timestamps.
- `payments`: student, enrollment, amount, method, reference, status, recorded-by actor, paid timestamp, reversal metadata.
- `certificates`: certificate number, student, enrollment, status, issue/revocation/reissue metadata, template snapshot where required.
- `institutions`: center profile and certificate policy/assets, scoped to the Admin or center model.
- `system_settings`: platform configuration with explicit ownership and validation.
- `audit_events`: actor, action, target type/ID, safe metadata, timestamp; append-only for application writes.
- `sessions`: hashed session token, user, expiry, revocation, timestamps, if using server-managed sessions.
- `registration_inquiries`: public course-registration submissions and notification delivery state.
- `verification_events`: certificate-number lookup result, timestamp, and privacy-safe request metadata.

### Relationship and scope rules

- A Student can have multiple enrollments.
- Each enrollment belongs to one Student, one program, and one owning Admin/center.
- Fee assignments and payments belong to an enrollment; payment actor is retained for audit/reporting.
- Certificates reference the student and completed enrollment; certificate number is unique.
- Admin access is restricted to their center and assigned students. System Admin access may be platform-wide. Students only see their own account and records.
- Use database constraints plus service-level rules for valid transitions (for example, certificate issue/revoke and payment reverse).

## 6. API delivery map

### Public and existing routes

- `GET /api/health`: report API and database readiness without exposing secrets.
- `POST /api/register`: validate and persist a registration inquiry, then attempt Telegram notification. A Telegram outage should not erase a successfully saved inquiry; return a clear accepted/notification status and retry asynchronously or through an outbox.
- `POST /chat`: retain current behavior, add rate limits and safe operational logging.
- `GET /api/v1/certificates/:number/verify`: public minimal certificate status lookup with abuse controls and privacy-safe event logging.

### Auth routes

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/password/change`
- Password reset request/complete routes after email delivery provider and reset policy are selected.

### System Admin routes

- Users: list/detail/create Admin or System Admin/update/status change.
- Platform settings: read/update validated settings.
- Audit: paginated read-only audit events.
- Operational dashboard aggregates.
- Backup status/operations only if a secure deployment-side backup process is implemented; do not create a web endpoint that exposes raw database dumps by default.

### Admin routes

- Center profile/settings and certificate assets.
- Students: list/detail/create/update/status, scoped to owning center.
- Programs: list/create/update/archive.
- Enrollments: create/list/update; completion confirm/reopen with audit.
- Fees: assignments, discounts, payment record/reversal, summaries and reports.
- Certificates: review, issue, revoke, reissue, and list.
- Verification history and center reports.

### Student routes

- Own profile read/update.
- Own enrollments/training status.
- Own fees/payments/receipts.
- Own certificates and download metadata.

## 7. Frontend integration

- Add a shared API client that uses the configured API base URL, credentials/cookies, consistent error parsing, and safe timeout behavior.
- Replace `DemoDataProvider`, `AuthProvider` demo sign-in, repository local-storage writes, and page-level `updateData` operations incrementally with API queries and mutations.
- Keep local UI preferences client-side only when they are not authoritative business records.
- Add loading, empty, validation, network, expired-session, and permission-denied states.
- On successful `/login` authentication, use the API-returned role to route to its dashboard.
- Remove demo reset, sample accounts, and browser backup/restore from production UI, or clearly gate them to a non-production demo mode.
- Preserve existing `/`, `/register`, chat, and responsive portal behavior.

## 8. Security and reliability controls

- Helmet, strict CORS allowlist, body-size limits, request validation, parameterized SQL, and centralized error handling.
- Rate limits for login, registration, chat, password reset, and public certificate lookup.
- Cookie flags (`HttpOnly`, `Secure` in production, `SameSite`) and CSRF protection appropriate to cookie-based state-changing requests.
- Password hashing, session revocation, login throttling, and account status checks.
- Object/center-level authorization checks to prevent IDOR across students, payments, and certificates.
- Upload validation by MIME/signature/size; store uploaded images/PDFs in object storage for production rather than large data URLs in MySQL.
- Redact credentials, tokens, passwords, and sensitive registration data from logs. Add request IDs and structured logs.
- Database least-privilege account, encrypted connections where supported, automated encrypted backups, and a documented restore drill.
- Do not put production credentials in Git, frontend env files, screenshots, or chat.

## 9. Testing and quality gates

- Unit tests for validation, role policy, financial calculations, state transitions, and calendar-independent date serialization.
- API integration tests against an isolated test MySQL database, including migration up/down or forward-recovery behavior.
- Authorization tests for each role, cross-center access denial, student self-scope, inactive users, and expired/revoked sessions.
- Regression tests for public registration, Telegram delivery failure behavior, chat, health, and certificate verification.
- Frontend integration checks for sign-in, role redirect, CRUD flows, loading/errors, and preservation of the landing/registration experience.
- Production build/lint and migration review are required before deployment.

## 10. Delivery phases

### Phase A — decisions and environment

- Confirm MySQL provider/version, local setup approach, production host, and backup owner.
- Confirm whether the app initially supports one fashion center or multiple centers. Default recommendation: model center ownership explicitly so future multi-center support does not require a schema rewrite.
- Confirm email/password login and secure cookie sessions, password reset delivery provider, and first System Admin bootstrap owner.
- Confirm registration-inquiry retention and Telegram outage handling.
- Confirm where uploaded profile/certificate files will live in production.

### Phase B — database foundation

- Add MySQL driver/pool configuration and environment validation.
- Add migration tooling, initial normalized schema, indexes, foreign keys, and seed/bootstrap tooling.
- Add DB-aware readiness health check and safe connection lifecycle.

### Phase C — API foundations and authentication

- Add consistent response/error handling, validation, request IDs, logging, rate limits, authentication, sessions, and role middleware.
- Implement and verify `/api/v1/auth/*` and System Admin account provisioning.

### Phase D — core business APIs

- Implement programs, students, enrollments, completion, fees/payments, certificates, settings, audit, and verification operations with transactions and authorization.
- Persist registration inquiries before notification and add a reliable retry/outbox strategy.

### Phase E — frontend cutover

- Replace local demo persistence and account chooser with API-backed pages in small role-area slices.
- Preserve usable demo mode only if explicitly retained and safely isolated from production.
- Verify each mutation and role scope against the backend before removing corresponding demo behavior.

### Phase F — production readiness

- Provision production MySQL, configure secrets/CORS/cookies/HTTPS, deploy migrations in a controlled release, and enable backups/monitoring.
- Run regression, authorization, migration, backup-restore, and production smoke checks.
- Document runbooks for deploy, rollback/forward recovery, incidents, and credential rotation.

## 11. Decisions required before implementation

1. **MySQL hosting:** which provider will host the production database, and which MySQL major version is available?
2. **Center model:** should release one support one center, or should multiple fashion centers be supported from the first schema/API version? (Recommended: schema-ready for multiple centers.)
3. **Login:** approve email/password with secure HTTP-only cookie sessions as the initial flow?
4. **Password reset:** which email provider/account should deliver reset messages? Until selected, password reset can be deferred, but account recovery needs an operational process.
5. **Registration:** should every public registration be stored as an inquiry even if Telegram is unavailable? (Recommended: yes.)
6. **File storage:** which object/file storage provider should hold profile images, institution assets, and certificate templates in production?
7. **Data migration:** should current browser demo records be copied into MySQL as initial demo content, or should production start empty with only a securely bootstrapped System Admin?
8. **Deployments:** where will the Express API run, and who owns MySQL backups and restore testing?

## 12. Completion criteria

- MySQL schema is migration-managed, backed up, and documented.
- No production portal account or business record depends on browser local storage.
- All three roles authenticate through the API and are authorized server-side at both role and record scope.
- Core portal writes are transactional, validated, audited, and covered by tests.
- Public landing, registration, chat, and certificate verification retain their intended behavior.
- Production secrets remain server-side; deployment, recovery, and monitoring procedures are documented.

## 13. Implementation status

Updated 2027-01-01.

- **Phase B:** MySQL configuration, initial schema migrations, connection pool, and database readiness check are implemented.
- **Phase C:** Cookie-based authentication, sign-in, sign-out, session lookup, and System Admin bootstrap are implemented.
- **Phase D:** Core portal APIs and the registration notification outbox are implemented. The local MySQL integration suite passed with `npm.cmd run test:phase-d`; its temporary fixtures were removed.
- **Phase E — implementation in place; role workflow verification pending:** The frontend API client and cookie-session sign-in are connected. Admin and Student portal records, System Admin account and center management, configuration, audit, profile, certificate verification, fee/payment workflows, and enrollment actions use the backend. Admin student creation can atomically create an account, enrollment, initial fee assignment, and optional first payment. Profile photos are stored through a server file-storage adapter and can be moved to object storage later. Browser demo seed and persistence code have been removed. Password reset/change and certificate template assets remain deferred. Admin and Student role sign-in and record workflows still need live checks with those accounts.
- **Phase F:** Not started.
