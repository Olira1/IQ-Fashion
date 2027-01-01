import certificateTemplateUrl from '../../assets/images/certificate.png';

const TEMPLATE_WIDTH_PX = 1248;
const TEMPLATE_HEIGHT_PX = 828;
const PAGE_WIDTH_MM = 297;
const PAGE_HEIGHT_MM = 210;

export function formatEthiopianCertificateDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('This certificate has no valid issue date.');
  const parts = new Intl.DateTimeFormat('en-u-ca-ethiopic-nu-latn', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC',
  }).formatToParts(date);
  const fields = Object.fromEntries(parts.filter((part) => ['year', 'month', 'day'].includes(part.type)).map((part) => [part.type, part.value]));
  return `${fields.day}/${fields.month}/${fields.year} E.C.`;
}

async function loadTemplateBytes() {
  const response = await fetch(certificateTemplateUrl);
  if (!response.ok) throw new Error('The certificate template image could not be loaded.');
  return new Uint8Array(await response.arrayBuffer());
}

function addStudentName(doc, name, x, y, maxWidth) {
  let fontSize = 14;
  doc.setFont('helvetica', 'bold');
  while (fontSize > 8) {
    doc.setFontSize(fontSize);
    if (doc.getTextWidth(name) <= maxWidth) break;
    fontSize -= 0.5;
  }
  doc.text(name, x, y, { maxWidth });
}

async function buildCertificatePdf(certificate) {
  if (!certificate || certificate.status !== 'issued') throw new Error('Only an issued certificate can be downloaded.');
  const certificateNumber = String(certificate.certificateNumber ?? '').trim();
  const studentName = String(certificate.studentName ?? '').trim();
  if (!certificateNumber || !studentName) throw new Error('The certificate is missing its number or student name.');

  const issueDate = formatEthiopianCertificateDate(certificate.issuedAt);
  const verificationUrl = new URL(`/verify/${encodeURIComponent(certificateNumber)}`, window.location.origin).toString();
  const [{ jsPDF }, { default: QRCode }] = await Promise.all([import('jspdf'), import('qrcode')]);
  const [templateBytes, qr] = await Promise.all([
    loadTemplateBytes(),
    QRCode.toDataURL(verificationUrl, { errorCorrectionLevel: 'M', margin: 2, width: 420 }),
  ]);

  const scale = Math.min(PAGE_WIDTH_MM / TEMPLATE_WIDTH_PX, PAGE_HEIGHT_MM / TEMPLATE_HEIGHT_PX);
  const renderedWidth = TEMPLATE_WIDTH_PX * scale;
  const renderedHeight = TEMPLATE_HEIGHT_PX * scale;
  const offsetX = (PAGE_WIDTH_MM - renderedWidth) / 2;
  const offsetY = (PAGE_HEIGHT_MM - renderedHeight) / 2;
  const pageX = (pixel) => offsetX + pixel * scale;
  const pageY = (pixel) => offsetY + pixel * scale;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.addImage(templateBytes, 'PNG', offsetX, offsetY, renderedWidth, renderedHeight);
  doc.setTextColor(28, 46, 65);
  addStudentName(doc, studentName, pageX(176), pageY(324), (600 - 176) * scale);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(issueDate, pageX(704), pageY(620), { maxWidth: (1014 - 704) * scale });

  const qrSize = 100 * scale;
  doc.addImage(qr, 'PNG', pageX(1080), pageY(628), qrSize, qrSize);
  doc.setFontSize(5);
  doc.text('SCAN TO VERIFY', pageX(1130), pageY(740), { align: 'center' });

  const safeFileName = certificateNumber.replace(/[^a-zA-Z0-9._-]/g, '_');
  return { doc, fileName: `${safeFileName}.pdf` };
}

export async function createCertificatePdfBlob(certificate) {
  const { doc } = await buildCertificatePdf(certificate);
  return doc.output('blob');
}

export async function downloadCertificatePdf(certificate) {
  const { doc, fileName } = await buildCertificatePdf(certificate);
  doc.save(fileName);
}
