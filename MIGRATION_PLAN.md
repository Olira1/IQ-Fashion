# IQ-Fashion Portal Migration Plan

## Confirmed workspace boundaries

- Writable target workspace: `C:\Users\hp\Desktop\CODING\IQ-Fashion`.
- Read-only source project: `C:\Users\hp\Desktop\CODING\AUTOMATE-CERTIFICATE-TEMPLATE`.
- The source project will be inspected and copied from only; no source files will be edited.
- IQ-Fashion's existing public landing page remains at `/`.
- The migrated app's entry point will be mounted at `/login`.

## Architecture findings

### IQ-Fashion today

- Frontend: React JavaScript with Vite, under `Frontend/`.
- Backend: Express JavaScript, under `Backend/`.
- The frontend currently serves its public home page at `/` and registration at `/register`.
- The backend currently provides health, registration, and chat endpoints.
- There is no existing authentication/session implementation, user-role model, portal data API, or backend storage for the migrated app's domain data.

### Source app today

- The source is a Vite React TypeScript app using React Router.
- Its portals, certificate workflows, reporting, demo records, and role routing are implemented in the frontend.
- Demo data is kept in browser local storage. The selected demo account is kept in session storage.
- The source role picker calls `signInAs` to select an active seeded demo account. It does not authenticate a person or establish a production-trustworthy identity.
- The source landing page (`src/features/auth/LandingPage.tsx`) is excluded from migration. The source has no separate production login screen; `/login` therefore needs an actual login entry UI.

## Role and backend mapping

| Source role | Source portal home | IQ-Fashion backend support found |
| --- | --- | --- |
| `system_admin` | `/system/dashboard` | None. No identity, role, or portal-data endpoint exists. |
| `fashion_admin` → `admin` | `/center/dashboard` | None. No identity, role, or portal-data endpoint exists. |
| `student` | `/student/dashboard` | None. No identity, role, or portal-data endpoint exists. |

IQ-Fashion's registration endpoint accepts course registration data and sends a notification through Telegram. It is not an account provisioning or sign-in endpoint. The current Express backend therefore cannot authenticate or authorize any of the three portal roles without adding a new identity and data contract.

## Proposed migration phases

1. **Establish the frontend boundary — started**
   - Keep IQ-Fashion's existing home page at `/` and registration page at `/register`.
   - Reserve `/login` and all `/login/*` paths for the migrated app so portal routes can live below that base path.
   - Include a temporary frontend entry page at `/login` until the actual login and portal components are ported.
   - Configure Vite/deployment rewrites so direct navigation and refreshes work for the new routes without sending `/` to the portal app.

2. **Port the source features to JavaScript — completed**
   - Copy the source feature, component, style, data, service, and utility code into `Frontend/src` with `.jsx` and `.js` extensions.
   - Remove TypeScript-only annotations, interfaces, and type imports while preserving runtime behavior.
   - Exclude the source landing page and its landing-only presentation. Add a dedicated `/login` entry using the frontend demo sign-in flow for now.
   - Rename the source `fashion_admin` role to `admin` throughout the migrated frontend while retaining its `/center/*` portal destination.
   - Preserve the existing React/Vite frontend and Express backend layout rather than replacing IQ-Fashion's project structure.
   - Route all migrated portal pages below the `/login` base with React Router. The role homes are `/login/system/dashboard`, `/login/center/dashboard`, and `/login/student/dashboard`.
   - Retain a small data compatibility conversion so previously stored `fashion_admin` demo accounts load as `admin` accounts.

3. **Port route guards and role navigation — completed**
   - Keep role-aware route protection and the source portal destinations:
     - System Admin → `/system/dashboard`
     - Fashion Design Admin → `/center/dashboard`
     - Student → `/student/dashboard`
   - Redirect a signed-in user from `/login` or the portal index to the matching role home.
   - Protect portal routes in the frontend with role guards. Server-side authorization is deferred with the backend work.

4. **Keep backend work deferred — completed as a scope decision**
   - For this migration, use the source app's browser-only demo sign-in and local-storage data model, with the admin role rename applied.
   - Defer production authentication, authorization enforcement, database persistence, and portal APIs to a future backend phase.
   - Keep IQ-Fashion's existing backend and its registration, chat, and health behavior unchanged during the frontend migration.

5. **Preserve feature coverage — completed**
   - Migrate the System Admin dashboard, user/configuration/audit/security/backup/profile pages.
   - Migrate Fashion Design Admin dashboard, institution/settings, students, training programs/completion, fees, certificates, verification, and reports.
   - Migrate Student dashboard, profile, training, fees, and certificates.
   - Migrate public certificate verification, PDF/QR features, shared app shell, repository/service logic, and supporting utilities, subject to replacing demo persistence for production data.

6. **Verify the integrated app — partially complete**
   - Production frontend build passes.
   - ESLint passes with no errors or warnings.
   - HTTP requests to `/`, `/login`, each role dashboard deep link, and a certificate verification deep link return the Vite SPA shell successfully.
   - Interactive role selection, denied-role redirects, and certificate verification were not browser-verified because the browser automation host was unavailable and Chrome reported concurrent user input.
   - Backend files remain unchanged; registration and chat endpoints were not exercised in this frontend pass.

## Future backend requirement

IQ-Fashion has no existing auth provider, user database, or portal API. The frontend-only migration will therefore preserve the source's browser-based demo account selection and local-storage data behavior. Those demo mechanisms are scaffolding only; production authentication, server-side role authorization, and durable portal data remain future backend work.

## Phase 2 delivery notes

- The source landing page was excluded. Its portal entry has been replaced with an IQ-Fashion-branded demo role selector at `/login`.
- The source TypeScript modules were converted to JavaScript/JSX under `Frontend/src/portal`.
- Added frontend dependencies for routing, PDF generation, and QR generation; the backend was not changed.
- No production sign-in or persistence is implied by the browser-only demo role selector.
- Coverage review found all 39 non-landing, non-bootstrap source modules in the JavaScript port, plus the source portal stylesheet. The TypeScript domain file was type-only and was intentionally omitted.

## Scope note

The source app's demo landing page is excluded. Its seeded demo data may be useful as development fixtures, but must not be treated as production identities or production records.
