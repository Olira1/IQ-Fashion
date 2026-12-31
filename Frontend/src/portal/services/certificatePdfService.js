import { formatDate } from '../features/system-admin/systemAdminUtils';
export async function downloadCertificatePdf(certificate, data) {
    const student = data.users.find((item) => item.id === certificate.studentUserId);
    const enrollment = data.enrollments.find((item) => item.id === certificate.enrollmentId);
    const program = data.programs.find((item) => item.id === enrollment?.programId);
    if (!student || !enrollment || !program || certificate.status !== 'issued')
        return;
    const fashionAdmin = data.users.find((item) => item.id === student.fashionAdminUserId);
    const templateImage = fashionAdmin?.certificateTemplateDataUrl?.startsWith('data:image/') ? fashionAdmin.certificateTemplateDataUrl : undefined;
    const verificationUrl = `${window.location.origin}/verify/${encodeURIComponent(certificate.certificateNumber)}`;
    const [{ jsPDF }, { default: QRCode }] = await Promise.all([import('jspdf'), import('qrcode')]);
    const qr = await QRCode.toDataURL(verificationUrl, { errorCorrectionLevel: 'M', margin: 1, width: 300 });
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    if (templateImage) {
        await addDataImage(doc, templateImage, 0, 0, 297, 210);
    }
    else {
        doc.setFillColor(255, 250, 241);
        doc.rect(0, 0, 297, 210, 'F');
        doc.setDrawColor(212, 170, 123);
        doc.setLineWidth(1.1);
        doc.rect(9, 9, 279, 192);
        doc.setDrawColor(234, 211, 181);
        doc.setLineWidth(.3);
        doc.rect(13, 13, 271, 184);
    }
    if (data.institution.logoDataUrl)
        await addDataImage(doc, data.institution.logoDataUrl, 20, 18, 24, 24);
    doc.setTextColor(23, 32, 51);
    doc.setFont('times', 'bold');
    doc.setFontSize(17);
    doc.text(data.institution.name, 148.5, 27, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(228, 105, 11);
    doc.setFontSize(9);
    doc.text('CERTIFICATE OF COMPLETION', 148.5, 45, { align: 'center', charSpace: 2 });
    doc.setTextColor(113, 121, 133);
    doc.setFont('times', 'normal');
    doc.setFontSize(12);
    doc.text('This certificate is proudly presented to', 148.5, 60, { align: 'center' });
    doc.setTextColor(16, 27, 49);
    doc.setFont('times', 'bold');
    doc.setFontSize(28);
    doc.text(student.name, 148.5, 78, { align: 'center' });
    doc.setDrawColor(244, 119, 22);
    doc.setLineWidth(.6);
    doc.line(103, 84, 194, 84);
    doc.setTextColor(104, 113, 127);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text('for successful completion of the training program', 148.5, 96, { align: 'center' });
    doc.setTextColor(184, 86, 23);
    doc.setFont('times', 'bold');
    doc.setFontSize(20);
    doc.text(program.name, 148.5, 108, { align: 'center' });
    doc.setTextColor(114, 122, 134);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Training duration: ${program.durationMonths} months`, 148.5, 118, { align: 'center' });
    doc.setTextColor(49, 60, 78);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(`Certificate number: ${certificate.certificateNumber}`, 148.5, 135, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.text(`Issued: ${formatDate(certificate.issuedAt ?? new Date().toISOString())}`, 148.5, 141, { align: 'center' });
    if (data.institution.signatureDataUrl)
        await addDataImage(doc, data.institution.signatureDataUrl, 104, 151, 38, 16);
    if (!data.institution.signatureDataUrl) {
        doc.setDrawColor(127, 135, 147);
        doc.line(102, 165, 145, 165);
    }
    doc.setTextColor(98, 107, 120);
    doc.setFontSize(7);
    doc.text('AUTHORIZED SIGNATURE', 123.5, 172, { align: 'center' });
    if (data.institution.sealDataUrl)
        await addDataImage(doc, data.institution.sealDataUrl, 160, 151, 24, 24);
    else {
        doc.setDrawColor(215, 142, 77);
        doc.circle(172, 163, 11);
        doc.setTextColor(198, 105, 36);
        doc.setFont('times', 'bold');
        doc.setFontSize(12);
        doc.text('A', 172, 167, { align: 'center' });
    }
    doc.addImage(qr, 'PNG', 248, 154, 24, 24);
    doc.setTextColor(104, 113, 127);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.text('SCAN TO VERIFY', 260, 181, { align: 'center' });
    doc.setTextColor(138, 144, 153);
    doc.setFontSize(7);
    doc.text(`${data.institution.address} · ${data.institution.website}`, 148.5, 191, { align: 'center' });
    doc.save(`${certificate.certificateNumber}.pdf`);
}
async function addDataImage(doc, dataUrl, x, y, width, height) {
    try {
        const image = new Image();
        await new Promise((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('Image could not be loaded')); image.src = dataUrl; });
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context)
            return;
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0);
        doc.addImage(canvas.toDataURL('image/jpeg', .92), 'JPEG', x, y, width, height, undefined, 'FAST');
    }
    catch {
        // Keep the certificate readable if a stored asset cannot be embedded.
    }
}
