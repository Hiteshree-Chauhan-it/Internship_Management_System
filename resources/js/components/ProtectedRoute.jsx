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
    const { user } = useAuth();

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return <Navigate to={ROLE_HOME[user.role] || '/login'} replace />;
    }

    return children;
}
