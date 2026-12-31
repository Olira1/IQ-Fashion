const created = (day) => `2026-01-${String(day).padStart(2, '0')}T09:00:00.000Z`;
export const seedData = {
    users: [
        { id: 'user-system-1', name: 'Selamawit Bekele', email: 'admin@atelier.demo', role: 'system_admin', status: 'active', phone: '+251 911 000 101', createdAt: created(2) },
        { id: 'user-fashion-1', name: 'Mekdes Tadesse', email: 'center@atelier.demo', role: 'admin', status: 'active', phone: '+251 911 000 202', createdAt: created(3) },
        { id: 'student-1', name: 'Liya Abebe', email: 'liya@example.demo', role: 'student', status: 'active', phone: '+251 911 101 001', studentId: 'FD-2026-001', fashionAdminUserId: 'user-fashion-1', createdAt: created(4) },
        { id: 'student-2', name: 'Yonas Bekele', email: 'yonas@example.demo', role: 'student', status: 'active', phone: '+251 911 101 002', studentId: 'FD-2026-002', fashionAdminUserId: 'user-fashion-1', createdAt: created(5) },
        { id: 'student-3', name: 'Hana Tesfaye', email: 'hana@example.demo', role: 'student', status: 'active', phone: '+251 911 101 003', studentId: 'FD-2026-003', fashionAdminUserId: 'user-fashion-1', createdAt: created(6) },
        { id: 'student-4', name: 'Dawit Girma', email: 'dawit@example.demo', role: 'student', status: 'active', phone: '+251 911 101 004', studentId: 'FD-2026-004', fashionAdminUserId: 'user-fashion-1', createdAt: created(7) },
        { id: 'student-5', name: 'Rahel Alemu', email: 'rahel@example.demo', role: 'student', status: 'active', phone: '+251 911 101 005', studentId: 'FD-2026-005', fashionAdminUserId: 'user-fashion-1', createdAt: created(8) },
        { id: 'student-6', name: 'Samuel Worku', email: 'samuel@example.demo', role: 'student', status: 'active', phone: '+251 911 101 006', studentId: 'FD-2026-006', fashionAdminUserId: 'user-fashion-1', createdAt: created(9) },
        { id: 'student-7', name: 'Mimi Kebede', email: 'mimi@example.demo', role: 'student', status: 'active', phone: '+251 911 101 007', studentId: 'FD-2026-007', fashionAdminUserId: 'user-fashion-1', createdAt: created(10) },
        { id: 'student-8', name: 'Abel Hailu', email: 'abel@example.demo', role: 'student', status: 'active', phone: '+251 911 101 008', studentId: 'FD-2026-008', fashionAdminUserId: 'user-fashion-1', createdAt: created(11) },
        { id: 'student-9', name: 'Saron Mekonnen', email: 'saron@example.demo', role: 'student', status: 'active', phone: '+251 911 101 009', studentId: 'FD-2026-009', fashionAdminUserId: 'user-fashion-1', createdAt: created(12) },
        { id: 'student-10', name: 'Kalkidan Getachew', email: 'kalkidan@example.demo', role: 'student', status: 'active', phone: '+251 911 101 010', studentId: 'FD-2026-010', fashionAdminUserId: 'user-fashion-1', createdAt: created(13) },
    ],
    programs: [
        { id: 'program-fashion', name: 'Fashion Design', description: 'Design principles, collection planning, and garment development.', durationMonths: 9, feeEtb: 18000, status: 'active', createdAt: created(1) },
        { id: 'program-pattern', name: 'Pattern Making', description: 'Drafting, fitting, and grading garment patterns.', durationMonths: 6, feeEtb: 12000, status: 'active', createdAt: created(1) },
        { id: 'program-garment', name: 'Garment Construction', description: 'Professional garment assembly and finishing techniques.', durationMonths: 6, feeEtb: 14000, status: 'active', createdAt: created(1) },
        { id: 'program-textile', name: 'Textile Design', description: 'Textile materials, surface design, and print development.', durationMonths: 4, feeEtb: 9000, status: 'active', createdAt: created(1) },
        { id: 'program-advanced', name: 'Advanced Fashion Design', description: 'Advanced studio practice and portfolio development.', durationMonths: 12, feeEtb: 24000, status: 'active', createdAt: created(1) },
    ],
    enrollments: Array.from({ length: 10 }, (_, index) => {
        const statuses = ['completed', 'in_progress', 'in_progress', 'enrolled', 'completed', 'in_progress', 'paused', 'enrolled', 'completed', 'in_progress'];
        const programIds = ['program-fashion', 'program-pattern', 'program-garment', 'program-textile', 'program-fashion', 'program-advanced', 'program-pattern', 'program-garment', 'program-textile', 'program-fashion'];
        const startDates = ['2025-10-10', '2026-03-10', '2026-05-10', '2026-09-10', '2025-09-10', '2026-01-10', '2026-11-10', '2026-08-10', '2025-09-10', '2026-04-10'];
        const expectedDates = ['2026-07-10', '2026-09-10', '2026-11-10', '2027-01-10', '2026-06-10', '2027-01-10', '2027-05-10', '2027-02-10', '2026-01-10', '2027-01-10'];
        const completionDates = ['2026-06-10', '', '', '', '2026-07-10', '', '', '', '2026-02-10', ''];
        const status = statuses[index];
        return {
            id: `enrollment-${index + 1}`,
            studentUserId: `student-${index + 1}`,
            programId: programIds[index],
            batchName: startDates[index].startsWith('2025') ? 'Batch 2025-A' : 'Batch 2026-A',
            startedAt: `${startDates[index]}T09:00:00.000Z`,
            expectedCompletionAt: `${expectedDates[index]}T09:00:00.000Z`,
            status,
            ...(status === 'completed' ? { completedAt: `${completionDates[index]}T09:00:00.000Z`, completionConfirmedBy: 'user-fashion-1' } : {}),
        };
    }),
    feeAssignments: [
        { id: 'fee-assignment-1', enrollmentId: 'enrollment-1', assignedAmountEtb: 18000, discountAmountEtb: 0, createdAt: created(4) },
        { id: 'fee-assignment-2', enrollmentId: 'enrollment-2', assignedAmountEtb: 12000, discountAmountEtb: 0, createdAt: created(5) },
        { id: 'fee-assignment-3', enrollmentId: 'enrollment-3', assignedAmountEtb: 14000, discountAmountEtb: 0, createdAt: created(6) },
        { id: 'fee-assignment-4', enrollmentId: 'enrollment-4', assignedAmountEtb: 9000, discountAmountEtb: 0, createdAt: created(7) },
        { id: 'fee-assignment-5', enrollmentId: 'enrollment-5', assignedAmountEtb: 18000, discountAmountEtb: 0, createdAt: created(8) },
        { id: 'fee-assignment-6', enrollmentId: 'enrollment-6', assignedAmountEtb: 24000, discountAmountEtb: 0, createdAt: created(9) },
        { id: 'fee-assignment-7', enrollmentId: 'enrollment-7', assignedAmountEtb: 12000, discountAmountEtb: 0, createdAt: created(10) },
        { id: 'fee-assignment-8', enrollmentId: 'enrollment-8', assignedAmountEtb: 14000, discountAmountEtb: 0, createdAt: created(11) },
        { id: 'fee-assignment-9', enrollmentId: 'enrollment-9', assignedAmountEtb: 9000, discountAmountEtb: 0, createdAt: created(12) },
        { id: 'fee-assignment-10', enrollmentId: 'enrollment-10', assignedAmountEtb: 18000, discountAmountEtb: 0, createdAt: created(13) },
    ],
    payments: [
        { id: 'payment-1', studentUserId: 'student-1', enrollmentId: 'enrollment-1', recordedByUserId: 'user-fashion-1', amountEtb: 10000, method: 'bank_transfer', paidAt: created(16), reference: 'CBE-FT-1042', status: 'confirmed' },
        { id: 'payment-2', studentUserId: 'student-1', enrollmentId: 'enrollment-1', recordedByUserId: 'user-fashion-1', amountEtb: 8000, method: 'cash', paidAt: created(20), status: 'confirmed' },
        { id: 'payment-3', studentUserId: 'student-2', enrollmentId: 'enrollment-2', recordedByUserId: 'user-fashion-1', amountEtb: 6000, method: 'cash', paidAt: created(22), status: 'confirmed' },
        { id: 'payment-4', studentUserId: 'student-3', enrollmentId: 'enrollment-3', recordedByUserId: 'user-fashion-1', amountEtb: 7000, method: 'bank_transfer', paidAt: created(25), reference: 'AW-20931', status: 'confirmed' },
        { id: 'payment-5', studentUserId: 'student-4', enrollmentId: 'enrollment-4', recordedByUserId: 'user-fashion-1', amountEtb: 4500, method: 'cash', paidAt: created(26), status: 'confirmed' },
        { id: 'payment-6', studentUserId: 'student-5', enrollmentId: 'enrollment-5', recordedByUserId: 'user-fashion-1', amountEtb: 12000, method: 'bank_transfer', paidAt: created(27), reference: 'CBE-FT-1108', status: 'confirmed' },
        { id: 'payment-7', studentUserId: 'student-6', enrollmentId: 'enrollment-6', recordedByUserId: 'user-fashion-1', amountEtb: 9000, method: 'cash', paidAt: created(28), status: 'confirmed' },
    ],
    certificates: [
        { id: 'certificate-1', certificateNumber: 'CERT-2026-0001', studentUserId: 'student-1', enrollmentId: 'enrollment-1', status: 'issued', issuedAt: '2026-07-10T09:00:00.000Z' },
        { id: 'certificate-2', certificateNumber: 'CERT-2026-0002', studentUserId: 'student-5', enrollmentId: 'enrollment-5', status: 'pending' },
        { id: 'certificate-3', certificateNumber: 'CERT-2025-0042', studentUserId: 'student-9', enrollmentId: 'enrollment-9', status: 'revoked', revokedAt: '2026-02-12T09:00:00.000Z', revocationReason: 'Correction required for the program title.' },
    ],
    verificationEvents: [],
    institution: {
        name: 'Atelier Fashion Training Center',
        address: 'Bole, Addis Ababa, Ethiopia',
        email: 'hello@atelierfashion.demo',
        phone: '+251 11 555 0180',
        website: 'www.atelierfashion.demo',
        description: 'Practical fashion education for the next generation of Ethiopian designers.',
        requireFullPaymentForCertificate: false,
    },
    systemSettings: {
        currency: 'ETB',
        dateFormat: 'en-GB',
        demoMode: true,
        platformName: 'Atelier Certificate Workspace',
        supportEmail: 'support@atelier.demo',
        sessionTimeoutMinutes: 60,
        maintenanceMode: false,
        adminTwoFactorDemo: false,
        loginNotificationsDemo: true,
    },
    auditEvents: [
        { id: 'audit-1', actorUserId: 'user-system-1', action: 'Created user account', target: 'Mekdes Tadesse', occurredAt: created(3) },
        { id: 'audit-2', actorUserId: 'user-fashion-1', action: 'Confirmed training completion', target: 'Liya Abebe', occurredAt: '2026-06-10T09:00:00.000Z' },
        { id: 'audit-3', actorUserId: 'user-fashion-1', action: 'Issued certificate', target: 'CERT-2026-0001', occurredAt: '2026-07-10T09:00:00.000Z' },
    ],
};
