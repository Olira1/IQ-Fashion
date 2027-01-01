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

- Replace the demo-only certificate PDF path with a service that accepts the current API certificate, student, enrollment/program, and center data.
- Use `certificate.png` as the initial background and create the QR from the application's current origin plus the certificate number route.
- Populate the name and issue date using the certificate record. Keep wording already printed in the image; do not duplicate it with PDF text.
- Validate long names and missing/unsupported fields so content stays within its printed area.
- Make template image selection/configuration easy to change when the user supplies a clean scan.

### Phase 3: Connect Admin and Student actions

- Add Preview / Download PDF to each issued certificate in the Admin Certificates page.
- Add Download PDF to each issued certificate in the Student Certificates page.
- Keep revoke and reissue behavior tied to the backend. Reissued certificates get a new certificate number and QR; revoked records remain verifiable as revoked.
- Show clear download errors if the template or PDF cannot be rendered.

### Phase 4: Verification and print review

- Check that the QR opens the matching certificate number and that valid, not-found, and revoked states show correctly.
- Review the PDF at screen size and print size for name/date placement, QR scanning, image fit, margins, and legibility.
- Ensure only public verification details are exposed by the QR page; do not put student email, phone, or other private account data in the QR payload.
- Run frontend lint/build and the relevant backend checks after implementation.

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
