export function createRecordId(prefix) {
    return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`}`;
}
export function appendSystemAudit(data, actor, action, target) {
    return [
        { id: createRecordId('audit'), actorUserId: actor.id, action, target, occurredAt: new Date().toISOString() },
        ...data.auditEvents,
    ];
}
export function formatDate(value) {
    return new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
export function initials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'U';
}
export function roleName(role) {
    if (role === 'system_admin')
        return 'System Admin';
    if (role === 'admin')
        return 'Admin';
    return 'Student';
}
