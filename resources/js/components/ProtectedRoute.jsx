import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export const ROLE_HOME = {
    student: '/student/dashboard',
    admin: '/admin/dashboard',
    guide: '/guide/projects',
    hod: '/hod/dashboard',
};

export default function ProtectedRoute({ allowedRoles, children }) {
    const { user, authLoading } = useAuth();

    if (authLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
                Verifying session...
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return <Navigate to={ROLE_HOME[user.role] || '/login'} replace />;
    }

    return children;
}
