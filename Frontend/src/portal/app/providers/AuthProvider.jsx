import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useDemoData } from './DemoDataProvider';
const AuthContext = createContext(null);
const SESSION_KEY = 'atelier.demo-session';
function getInitialUser(data) {
    if (typeof window === 'undefined')
        return null;
    const id = window.sessionStorage.getItem(SESSION_KEY);
    return data.find((user) => user.id === id && user.status === 'active') ?? null;
}
export function AuthProvider({ children }) {
    const { data } = useDemoData();
    const [user, setUser] = useState(() => getInitialUser(data.users));
    useEffect(() => {
        if (!user)
            return;
        const refreshed = data.users.find((account) => account.id === user.id && account.status === 'active');
        if (!refreshed) {
            window.sessionStorage.removeItem(SESSION_KEY);
            setUser(null);
        }
        else if (refreshed !== user) {
            setUser(refreshed);
        }
    }, [data.users, user]);
    const signInAs = useCallback((role, userId) => {
        const account = data.users.find((candidate) => candidate.id === userId && candidate.role === role && candidate.status === 'active')
            ?? data.users.find((candidate) => candidate.role === role && candidate.status === 'active');
        if (!account)
            return;
        window.sessionStorage.setItem(SESSION_KEY, account.id);
        setUser(account);
    }, [data.users]);
    const signOut = useCallback(() => {
        window.sessionStorage.removeItem(SESSION_KEY);
        setUser(null);
    }, []);
    const value = useMemo(() => ({ user, signInAs, signOut }), [user, signInAs, signOut]);
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() {
    const value = useContext(AuthContext);
    if (!value)
        throw new Error('useAuth must be used inside AuthProvider');
    return value;
}
