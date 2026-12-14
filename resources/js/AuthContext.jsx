import React, { createContext, useContext, useState } from 'react';
import { api } from './api';

const AuthContext = createContext(null);
const USER_STORAGE_KEY = 'ims_current_user';

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => {
        try {
            const saved = localStorage.getItem(USER_STORAGE_KEY);
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });

    const login = async (email) => {
        const loggedInUser = await api.login(email);
        setUser(loggedInUser);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(loggedInUser));
        return loggedInUser;
    };

    const loginAsRole = async (role) => {
        const loggedInUser = await api.loginByRole(role);
        setUser(loggedInUser);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(loggedInUser));
        return loggedInUser;
    };

    const logout = () => {
        setUser(null);
        localStorage.removeItem(USER_STORAGE_KEY);
    };

    return (
        <AuthContext.Provider value={{ user, login, loginAsRole, logout }}>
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
