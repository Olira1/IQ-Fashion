# IQ-Fashion Certificate Feature Plan

## Goal

Use the existing `Frontend/src/assets/images/certificate.png` as the first digital certificate design, add each issued certificate's student and issue details, and include a QR code that opens IQ-Fashion's public verification page. The current image can be replaced by a clean scan later without changing certificate records or verification links.

## Current implementation

- The Admin Certificates page can issue, revoke, and reissue certificate records through the Express API.
- The MySQL certificate record already has a unique certificate number, enrollment relationship, issue status, and issue date.
- Public verification already looks up a certificate by number at `/verify/:certificateNumber` and reports issued or revoked status.
- `certificate.png` is in the frontend assets, but the production certificate workflow does not use it yet.
- `certificatePdfService.js` generates a separate generic PDF and QR, but it still depends on the old demo data shape. It is not connected to the current MySQL-backed Admin or Student certificate pages.
- The supplied image includes the center heading, logo, printed wording, a student photo box, stamps/signature, and blank lines for student name and issue date. It is a photographed design, so some perspective and lighting variation may appear in print.

## Proposed user flow

1. An Admin confirms a student's training completion and issues a certificate using the existing workflow.
2. The system generates or assigns the unique certificate number and records its issue date.
3. The Admin can preview and download a landscape PDF using the center's certificate design.
4. The PDF overlays the student's name and issue date in the intended blank areas and places a QR code in a clear area that does not cover the photo box, stamps, signature, or printed wording.
5. Scanning the QR opens `/verify/:certificateNumber`. The page checks the live backend record, so a revoked certificate does not continue to appear valid.
6. The Student Certificates page offers a download for issued certificates only.

## Implementation phases

### Phase 1: Template fit and field mapping

- **Completed:** measured the source image at 1248 × 828 px (1.507:1). It fits A4 landscape at 297 × 197.1 mm with the aspect ratio preserved, leaving about 6.45 mm above and below.
- **Completed:** generated a sample PDF and image proof with a sample student name, Ethiopian issue date, and QR. Proof artifacts: `certificate-template-proof.pdf` and `certificate-template-proof.png` in the workspace root. The sample QR points to localhost and is for layout review only; it is not a production certificate link.
- **Initial placement map:** name overlays the blank line after “Mr/Ms.” (approximately x=176 px, baseline y=324 px); issue date overlays the printed date line (approximately x=704 px, baseline y=620 px); QR is in the open lower-right area (approximately x=1080 px, y=628 px, 100 × 100 px, about 23.8 mm square at A4 size). Preserve a white quiet zone around the QR and keep it clear of the date line and footer.
- **Completed:** the proof retains the photo box, printed wording, stamps, and instructor signature without overlays.
- **Print limitation:** the image is a photographed 1248 px wide design, which gives roughly 107 pixels per inch when fitted to A4 width. Its perspective, lighting variation, and resolution will be visible in print. The proof is suitable for evaluating placement; a clean scan is still recommended for the final production template.
- **Still needed in later phases:** check the QR at actual print size and against the deployed verification URL. The layout proof alone does not establish real-world scanning reliability.

### Phase 2: Production PDF generation

- **Completed:** replaced the old demo-data PDF implementation with a service that accepts a certificate record from the current API shape (`certificateNumber`, `studentName`, `issuedAt`, and `status`).
- **Completed:** the service uses the bundled certificate image, preserves its aspect ratio on landscape A4, and overlays the student name and Ethiopian issue date at the Phase 1 positions.
- **Completed:** it generates a QR link using the current site origin and `/verify/:certificateNumber`, with a quiet zone and a scan label.
- **Completed:** non-issued records, missing certificate identity, invalid issue dates, and failed template loads produce clear errors. Long names shrink to fit the printed name line.
- **Completed:** template dimensions and placement values are isolated at the top of `certificatePdfService.js` so the clean scan can replace the image with a coordinate adjustment later.
- **Not part of this phase:** Admin and Student download buttons are not connected yet; that is Phase 3. A real deployed QR and print-size scan remain for Phase 4.

### Phase 3: Connect Admin and Student actions

- **Completed:** added PDF preview and download actions to issued certificates in the Admin Certificates page.
- **Completed:** added a PDF download action to issued certificates in the Student Certificates page. Revoked and other non-issued records do not show the action.
- **Completed:** both pages use the same service and show a clear page-level error if template loading or PDF generation fails.
- Existing revoke and reissue operations remain connected to the backend. Reissued records receive their own number and therefore a different QR URL; revoked records remain verifiable as revoked.
- **Completed:** certificate issue dates shown on both certificate pages use Ethiopian day/month/year formatting, matching the generated PDF.

### Phase 4: Verification and print review

- **Completed:** generated a PDF from the production service using a sample issued-certificate record. The output was a valid PDF and included the sample student name, `23/04/2019 E.C.` for the sample Gregorian issue date of 2027-01-01, and the scan label.
- **Completed:** confirmed the QR is built from the current site origin plus `/verify/:certificateNumber`; the public verification page performs a live lookup and branches for issued, revoked, not-found, pending, and lookup-error states.
- **Completed:** confirmed the QR payload contains only the verification URL and certificate number. Student contact/account fields are not passed to the PDF service.
- **Completed:** frontend lint and production build pass.
- **Pending physical review:** QR scanning from a paper print and print-size legibility cannot be confirmed from a screen-generated PDF alone. Review a printed copy when available; the current photograph is low resolution for A4 printing.
- **Not run:** live verification requests were not sent, to avoid adding sample lookups to the production-style verification event log. The verification route and UI behavior were inspected in code.

### Phase 5: Replace the background with the clean scan later

- Replace the template asset or configure the scanned image as the active center template.
- Recheck layout coordinates and print quality, then update the template proof.
- Keep certificate records, certificate numbers, QR routes, and verification history unchanged.

## Data and security decisions

- QR payload: a URL to the existing public verification route, not a static validity claim.
- Certificate number: generated/recorded by the backend and treated as the lookup key.
- PDF contents: student name, program wording that matches the certificate design, issue date, certificate number if the design has a suitable location, and verification QR.
- Public page contents: certificate number, issuing center, program, issue date, and current status only. Private account details remain hidden.
- Template storage: begin with the current bundled asset because there is one initial center and no production template-management API. Keep PDF generation isolated so a future per-center uploaded template can be added without changing verification behavior.

## Acceptance criteria

- An issued certificate can be previewed/downloaded as a landscape PDF using the supplied image.
- The student's name and issue date are readable and aligned to the intended blank lines.
- The QR scans from a printed copy and opens the exact certificate's live verification page.
- A revoked certificate's verification page clearly reports revoked status.
- The Student portal only offers downloads for issued certificates.
- Replacing the image with a clean scan requires updating the template asset/configuration and its layout coordinates, not rewriting certificate issuance or QR verification.

## Open design choice for implementation

The current image has a printed photo placeholder. The first pass will preserve that box and not add student photos unless the user asks for them. QR placement will be finalized against a generated proof so it stays readable and avoids the printed content.
