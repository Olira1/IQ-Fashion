import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../../services/apiClient';
const AuthContext = createContext(null);

function normalizeUser(user) {
    return {
        id: user.id,
        centerId: user.centerId ?? null,
        name: user.fullName,
        email: user.email,
        phone: user.phone ?? '',
        profilePhotoUrl: user.profilePhotoUrl ?? null,
        studentId: user.studentId ?? null,
        role: user.role,
        status: 'active',
    };
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [authError, setAuthError] = useState('');

    useEffect(() => {
        let active = true;
        apiRequest('/api/v1/auth/me')
            .then((result) => {
                if (active) setUser(normalizeUser(result.data.user));
            })
            .catch((error) => {
                if (active && error.status !== 401) setAuthError(error.message);
            })
            .finally(() => {
                if (active) setIsLoading(false);
            });
        return () => { active = false; };
    }, []);

    const signIn = useCallback(async (email, password) => {
        setAuthError('');
        const result = await apiRequest('/api/v1/auth/login', {
            method: 'POST',
            body: { email, password },
        });
        const nextUser = normalizeUser(result.data.user);
        setUser(nextUser);
        return nextUser;
    }, []);

    const signOut = useCallback(() => {
        setUser(null);
        setAuthError('');
        return apiRequest('/api/v1/auth/logout', { method: 'POST' }).catch(() => {});
    }, []);

    const updateProfilePhoto = useCallback((profilePhotoUrl) => {
        setUser((current) => current ? { ...current, profilePhotoUrl } : current);
    }, []);

    const value = useMemo(() => ({ user, isLoading, authError, signIn, signOut, updateProfilePhoto }), [user, isLoading, authError, signIn, signOut, updateProfilePhoto]);
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
    const value = useContext(AuthContext);
    if (!value)
        throw new Error('useAuth must be used inside AuthProvider');
    return value;
}
