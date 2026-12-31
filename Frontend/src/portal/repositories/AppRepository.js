import { STORAGE_KEY, STORAGE_VERSION } from '../constants/storage';
import { seedData } from '../data/seed';
export function isAppData(value) {
    if (!value || typeof value !== 'object')
        return false;
    const data = value;
    const settings = data.systemSettings;
    const institution = data.institution;
    return Array.isArray(data.users)
        && Array.isArray(data.programs)
        && Array.isArray(data.enrollments)
        && Array.isArray(data.payments)
        && Array.isArray(data.feeAssignments)
        && Array.isArray(data.certificates)
        && Array.isArray(data.verificationEvents)
        && Array.isArray(data.auditEvents)
        && data.users.every((item) => !!item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.email === 'string' && ['system_admin', 'admin', 'fashion_admin', 'student'].includes(item.role) && ['active', 'inactive'].includes(item.status) && (item.fashionAdminUserId === undefined || typeof item.fashionAdminUserId === 'string') && (item.certificateTemplateDataUrl === undefined || typeof item.certificateTemplateDataUrl === 'string') && (item.certificateTemplateName === undefined || typeof item.certificateTemplateName === 'string'))
        && data.programs.every((item) => !!item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.feeEtb === 'number')
        && data.enrollments.every((item) => !!item && typeof item.id === 'string' && typeof item.studentUserId === 'string' && typeof item.programId === 'string' && (item.batchName === undefined || typeof item.batchName === 'string'))
        && data.payments.every((item) => !!item && typeof item.id === 'string' && typeof item.amountEtb === 'number' && (item.recordedByUserId === undefined || typeof item.recordedByUserId === 'string'))
        && data.feeAssignments.every((item) => !!item && typeof item.id === 'string' && typeof item.enrollmentId === 'string' && typeof item.assignedAmountEtb === 'number' && typeof item.discountAmountEtb === 'number')
        && data.certificates.every((item) => !!item && typeof item.id === 'string' && typeof item.certificateNumber === 'string')
        && data.verificationEvents.every((item) => !!item && typeof item.id === 'string' && typeof item.certificateNumber === 'string' && typeof item.result === 'string')
        && data.auditEvents.every((item) => !!item && typeof item.id === 'string' && typeof item.action === 'string')
        && !!institution && typeof institution.name === 'string' && typeof institution.requireFullPaymentForCertificate === 'boolean'
        && !!settings && settings.currency === 'ETB' && ['en-GB', 'en-US'].includes(settings.dateFormat)
        && typeof settings.platformName === 'string' && typeof settings.supportEmail === 'string'
        && typeof settings.sessionTimeoutMinutes === 'number' && typeof settings.maintenanceMode === 'boolean';
}
export class LocalStorageAppRepository {
    load() {
        if (typeof window === 'undefined')
            return { data: structuredClone(seedData), recovered: false };
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            const data = structuredClone(seedData);
            this.save(data);
            return { data, recovered: false };
        }
        try {
            const envelope = JSON.parse(raw);
            if (typeof envelope !== 'object' || !envelope)
                throw new Error('Invalid storage envelope');
            const stored = envelope;
            if (stored.version !== STORAGE_VERSION || !stored.data || !isAppData(stored.data))
                throw new Error('Unsupported or malformed data');
            const data = stored.data;
            const users = data.users.map((user) => {
                if (user.role === 'fashion_admin')
                    user = { ...user, role: 'admin' };
                if (user.role === 'system_admin' && user.status !== 'active')
                    return { ...user, status: 'active' };
                if (user.role === 'student' && !user.fashionAdminUserId && defaultFashionAdminId)
                    return { ...user, fashionAdminUserId: defaultFashionAdminId };
                return user;
            });
            const defaultFashionAdminId = users.find((user) => user.role === 'admin')?.id;
            const enrollments = data.enrollments.map((enrollment) => {
                if (enrollment.batchName)
                    return enrollment;
                const year = new Date(enrollment.startedAt).getUTCFullYear();
                return { ...enrollment, batchName: Number.isFinite(year) ? `Batch ${year}-A` : 'Batch Unassigned' };
            });
            const payments = data.payments.map((payment) => {
                if (payment.recordedByUserId)
                    return payment;
                const student = users.find((user) => user.id === payment.studentUserId);
                const recordedByUserId = student?.fashionAdminUserId ?? defaultFashionAdminId;
                return recordedByUserId ? { ...payment, recordedByUserId } : payment;
            });
            const changed = users.some((user, index) => user !== data.users[index])
                || enrollments.some((enrollment, index) => enrollment !== data.enrollments[index])
                || payments.some((payment, index) => payment !== data.payments[index]);
            const normalizedData = changed ? { ...data, users, enrollments, payments } : data;
            if (normalizedData !== data)
                this.save(normalizedData);
            return { data: normalizedData, recovered: false };
        }
        catch {
            const data = structuredClone(seedData);
            this.save(data);
            return { data, recovered: true };
        }
    }
    save(data) {
        if (typeof window === 'undefined')
            return;
        const envelope = { version: STORAGE_VERSION, data };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    }
    reset() {
        const data = structuredClone(seedData);
        this.save(data);
        return data;
    }
}
export const appRepository = new LocalStorageAppRepository();
