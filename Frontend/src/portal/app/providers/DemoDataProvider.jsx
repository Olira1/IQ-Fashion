import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { demoDataService } from '../../services/demoDataService';
const DemoDataContext = createContext(null);
export function DemoDataProvider({ children }) {
    const [loaded] = useState(() => demoDataService.load());
    const [data, setData] = useState(loaded.data);
    const [recovered] = useState(loaded.recovered);
    const [scopeYear, setScopeYear] = useState('all');
    const [scopeBatch, setScopeBatch] = useState('all');
    const [scopeAdminId, setScopeAdminId] = useState('all');
    const availableFashionAdmins = useMemo(() => data.users.filter((user) => user.role === 'admin'), [data.users]);
    const enrollmentsForAdmin = useMemo(() => data.enrollments.filter((enrollment) => scopeAdminId === 'all' || data.users.some((user) => user.id === enrollment.studentUserId && user.fashionAdminUserId === scopeAdminId)), [data.enrollments, data.users, scopeAdminId]);
    const availableYears = useMemo(() => [...new Set(enrollmentsForAdmin.map((enrollment) => String(new Date(enrollment.startedAt).getUTCFullYear())))].filter((year) => year !== 'NaN').sort((a, b) => b.localeCompare(a)), [enrollmentsForAdmin]);
    const availableBatches = useMemo(() => [...new Set(enrollmentsForAdmin.filter((enrollment) => scopeYear === 'all' || String(new Date(enrollment.startedAt).getUTCFullYear()) === scopeYear).map((enrollment) => enrollment.batchName || 'Batch Unassigned'))].sort((a, b) => a.localeCompare(b)), [enrollmentsForAdmin, scopeYear]);
    const scopedData = useMemo(() => {
        if (scopeYear === 'all' && scopeBatch === 'all' && scopeAdminId === 'all')
            return data;
        const studentsForAdmin = new Set(data.users.filter((user) => user.role === 'student' && (scopeAdminId === 'all' || user.fashionAdminUserId === scopeAdminId)).map((user) => user.id));
        const enrollments = data.enrollments.filter((enrollment) => studentsForAdmin.has(enrollment.studentUserId) && (scopeYear === 'all' || String(new Date(enrollment.startedAt).getUTCFullYear()) === scopeYear) && (scopeBatch === 'all' || (enrollment.batchName || 'Batch Unassigned') === scopeBatch));
        const enrollmentIds = new Set(enrollments.map((enrollment) => enrollment.id));
        const studentIds = new Set(enrollments.map((enrollment) => enrollment.studentUserId));
        const certificates = data.certificates.filter((certificate) => enrollmentIds.has(certificate.enrollmentId));
        const certificateNumbers = new Set(certificates.map((certificate) => certificate.certificateNumber));
        return {
            ...data,
            users: data.users.filter((user) => user.role === 'student' ? studentIds.has(user.id) : user.role === 'admin' ? (scopeAdminId === 'all' || user.id === scopeAdminId) : true),
            enrollments,
            feeAssignments: data.feeAssignments.filter((assignment) => enrollmentIds.has(assignment.enrollmentId)),
            payments: data.payments.filter((payment) => enrollmentIds.has(payment.enrollmentId)),
            certificates,
            verificationEvents: data.verificationEvents.filter((event) => certificateNumbers.has(event.certificateNumber)),
        };
    }, [data, scopeAdminId, scopeBatch, scopeYear]);
    const updateData = useCallback((next) => {
        setData(next);
        demoDataService.save(next);
    }, []);
    const resetData = useCallback(() => setData(demoDataService.reset()), []);
    useEffect(() => {
        const onStorage = (event) => {
            if (event.key === null)
                setData(demoDataService.load().data);
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);
    const value = useMemo(() => ({ data, scopedData, scopeYear, scopeBatch, scopeAdminId, availableFashionAdmins, availableYears, availableBatches, setScopeYear, setScopeBatch, setScopeAdminId, recovered, updateData, resetData }), [data, scopedData, scopeYear, scopeBatch, scopeAdminId, availableFashionAdmins, availableYears, availableBatches, recovered, updateData, resetData]);
    return <DemoDataContext.Provider value={value}>{children}</DemoDataContext.Provider>;
}
// eslint-disable-next-line react-refresh/only-export-components
export function useDemoData() {
    const value = useContext(DemoDataContext);
    if (!value)
        throw new Error('useDemoData must be used inside DemoDataProvider');
    return value;
}
