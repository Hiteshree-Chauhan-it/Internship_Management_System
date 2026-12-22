import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import '../css/app.css';
import { AuthProvider, useAuth } from './AuthContext';
import ProtectedRoute, { ROLE_HOME } from './components/ProtectedRoute';

import Login from './pages/Login';

const Notifications = lazy(() => import('./pages/Notifications'));
const Profile = lazy(() => import('./pages/Profile'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));

const StudentDashboard = lazy(() => import('./pages/student/Dashboard'));
const StudentRequestForm = lazy(() => import('./pages/student/RequestForm'));
const StudentReports = lazy(() => import('./pages/student/Reports'));
const StudentAttendance = lazy(() => import('./pages/student/Attendance'));

const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminRequests = lazy(() => import('./pages/admin/Requests'));
const AdminRequestDetail = lazy(() => import('./pages/admin/RequestDetail'));
const AdminProjects = lazy(() => import('./pages/admin/Projects'));
const AdminRecords = lazy(() => import('./pages/admin/Records'));

const GuideProjects = lazy(() => import('./pages/guide/Projects'));
const GuideProjectDetail = lazy(() => import('./pages/guide/ProjectDetail'));
const GuideWeeklyTasks = lazy(() => import('./pages/guide/WeeklyTasks'));
const GuideAttendance = lazy(() => import('./pages/guide/Attendance'));

const HodDashboard = lazy(() => import('./pages/hod/Dashboard'));
const HodAllocations = lazy(() => import('./pages/hod/Allocations'));
const HodAddStudents = lazy(() => import('./pages/hod/AddStudents'));
const HodAddGuides = lazy(() => import('./pages/hod/AddGuides'));
const CompanyPartners = lazy(() => import('./pages/CompanyPartners'));

function PageLoader() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="text-center text-sm text-slate-500">
        <div className="inline-block w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mb-2" />
        <p>Loading...</p>
      </div>
    </div>
  );
}

function RootRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_HOME[user.role] || '/login'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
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
              path="/admin/company-partners"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <CompanyPartners />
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
              path="/guide/weekly-tasks"
              element={
                <ProtectedRoute allowedRoles={['guide']}>
                  <GuideWeeklyTasks />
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
              path="/hod/company-partners"
              element={
                <ProtectedRoute allowedRoles={['hod']}>
                  <CompanyPartners />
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
            <Route
              path="/hod/add-guides"
              element={
                <ProtectedRoute allowedRoles={['hod']}>
                  <HodAddGuides />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </Suspense>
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
