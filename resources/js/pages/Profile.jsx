import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, ShieldCheck, UserCircle, Mail, Building2, GraduationCap } from 'lucide-react';
import Layout from '../components/Layout';
import { Button, Input } from '../components/FormFields';
import { useAuth } from '../AuthContext';
import { api } from '../api';

export default function Profile() {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError('New password must be at least 8 characters long and include both letters and numbers.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setSuccess(res.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message || 'Could not update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout title="My Profile & Security">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Read-Only Institutional Details */}
        <div className="lg:col-span-1 bg-white rounded-lg border border-slate-200 p-6 shadow-xs h-fit space-y-5">
          <div className="flex items-center gap-3.5 pb-4 border-b border-slate-200">
            <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-lg font-bold shrink-0">
              {user?.name?.charAt(0) || 'U'}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 truncate">{user?.name}</h2>
              <p className="text-xs text-indigo-600 font-medium uppercase">{user?.role}</p>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-2.5">
              <UserCircle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Full Name</p>
                <p className="font-medium text-slate-900">{user?.name}</p>
              </div>
            </div>

            {user?.rollNo && (
              <div className="flex items-start gap-2.5">
                <GraduationCap className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">Roll Number</p>
                  <p className="font-mono font-medium text-slate-900">{user.rollNo}</p>
                </div>
              </div>
            )}

            <div className="flex items-start gap-2.5">
              <Building2 className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">Department</p>
                <p className="font-medium text-slate-900">{user?.department || '—'}</p>
              </div>
            </div>

            {user?.semester && (
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">Semester</p>
                  <p className="font-medium text-slate-900">{user.semester}</p>
                </div>
              </div>
            )}

            <div className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-slate-500">Email Address</p>
                <p className="font-medium text-slate-900 break-all">{user?.email}</p>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
            Institutional profile details are managed by the college administration.
          </p>
        </div>

        {/* Change Password & Recovery Card */}
        <div className="lg:col-span-2 bg-white rounded-lg border border-slate-200 p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200 mb-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-600" />
                <span>Change Password</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Use a strong password with at least 8 characters including letters and numbers.
              </p>
            </div>
            <Link
              to={`/forgot-password?email=${encodeURIComponent(user?.email || '')}`}
              className="text-xs font-medium text-indigo-600 hover:underline shrink-0"
            >
              Forgot current password?
            </Link>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
            <Input
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              required
            />
            <Input
              label="New Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 chars (letters & numbers)"
              helperText="Must include at least 8 characters, 1 letter, and 1 number."
              required
            />
            <Input
              label="Confirm New Password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              required
            />

            <div className="pt-2">
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Updating Password...' : 'Update Password'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
}
