import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import '../css/app.css';
import { AuthProvider, useAuth } from './AuthContext';
import ProtectedRoute, { ROLE_HOME } from './components/ProtectedRoute';

import Login from './pages/Login';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import ResetPassword from './pages/ResetPassword';

import StudentDashboard from './pages/student/Dashboard';
import StudentRequestForm from './pages/student/RequestForm';
import StudentReports from './pages/student/Reports';
import StudentAttendance from './pages/student/Attendance';

import AdminDashboard from './pages/admin/Dashboard';
import AdminRequests from './pages/admin/Requests';
import AdminRequestDetail from './pages/admin/RequestDetail';
import AdminProjects from './pages/admin/Projects';
import AdminRecords from './pages/admin/Records';
import AdminTasks from './pages/admin/Tasks';

import GuideProjects from './pages/guide/Projects';
import GuideProjectDetail from './pages/guide/ProjectDetail';
import GuideAttendance from './pages/guide/Attendance';

import HodDashboard from './pages/hod/Dashboard';
import HodAllocations from './pages/hod/Allocations';
import HodAddStudents from './pages/hod/AddStudents';

function RootRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_HOME[user.role] || '/login'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ResetPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <Notifications />
              </ProtectedRoute>
            }
          />

          {/* Student Routes */}
          <Route
            path="/student/dashboard"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/request"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentRequestForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/reports"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/attendance"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <StudentAttendance />
              </ProtectedRoute>
            }
          />

          {/* Admin Routes */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/requests"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminRequests />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/requests/:id"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminRequestDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/projects"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminProjects />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/records"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminRecords />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/tasks"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminTasks />
              </ProtectedRoute>
            }
          />

          {/* Guide Routes */}
          <Route
            path="/guide/projects"
            element={
              <ProtectedRoute allowedRoles={['guide']}>
                <GuideProjects />
              </ProtectedRoute>
            }
          />
          <Route
            path="/guide/projects/:id"
            element={
              <ProtectedRoute allowedRoles={['guide']}>
                <GuideProjectDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/guide/attendance"
            element={
              <ProtectedRoute allowedRoles={['guide']}>
                <GuideAttendance />
              </ProtectedRoute>
            }
          />

          {/* Super Admin / HOD Routes */}
          <Route
            path="/hod/dashboard"
            element={
              <ProtectedRoute allowedRoles={['hod']}>
                <HodDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hod/allocations"
            element={
              <ProtectedRoute allowedRoles={['hod']}>
                <HodAllocations />
              </ProtectedRoute>
            }
          />
          <Route
            path="/hod/add-students"
            element={
              <ProtectedRoute allowedRoles={['hod']}>
                <HodAddStudents />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
