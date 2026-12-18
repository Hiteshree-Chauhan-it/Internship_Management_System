import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, clearStoredAuth, getStoredToken } from './api';

const AuthContext = createContext(null);
const USER_STORAGE_KEY = 'ims_current_user';

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => {
        try {
            if (!getStoredToken()) return null;
            const saved = localStorage.getItem(USER_STORAGE_KEY);
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });
    const [authLoading, setAuthLoading] = useState(() => Boolean(getStoredToken()));

    useEffect(() => {
        let active = true;
        const token = getStoredToken();

        if (!token) {
            setAuthLoading(false);
            return;
        }

        api.getCurrentUser()
            .then((freshUser) => {
                if (active) {
                    setUser(freshUser);
                }
            })
            .catch(() => {
                if (active) {
                    clearStoredAuth();
                    setUser(null);
                }
            })
            .finally(() => {
                if (active) {
                    setAuthLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        const handleUnauthorized = () => {
            setUser(null);
        };
        window.addEventListener('ims:unauthorized', handleUnauthorized);
        return () => window.removeEventListener('ims:unauthorized', handleUnauthorized);
    }, []);

    const login = async (email, password) => {
        const loggedInUser = await api.login(email, password);
        setUser(loggedInUser);
        return loggedInUser;
    };

    const loginAsRole = async (role) => {
        const loggedInUser = await api.loginByRole(role);
        setUser(loggedInUser);
        return loggedInUser;
    };

    const logout = async () => {
        await api.logout();
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, authLoading, login, loginAsRole, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error('useAuth must be used inside an AuthProvider');
    }
    return ctx;
}
