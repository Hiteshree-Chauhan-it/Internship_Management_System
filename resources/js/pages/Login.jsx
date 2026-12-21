import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { GraduationCap, ShieldCheck, UserCheck, Users, BookOpen } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { ROLE_HOME } from '../components/ProtectedRoute';
import { Button, Input } from '../components/FormFields';

const DEMO_ROLES = [
  {
    role: 'student',
    label: 'Student',
    email: 'aarav.sharma@college.edu',
    desc: 'Submit requests & weekly reports',
    icon: BookOpen,
  },
  {
    role: 'admin',
    label: 'Admin (T&P)',
    email: 'admin@college.edu',
    desc: 'Verify requests & allocate guides',
    icon: ShieldCheck,
  },
  {
    role: 'guide',
    label: 'Faculty Guide',
    email: 'guide@college.edu',
    desc: 'Evaluate student reports & marks',
    icon: UserCheck,
  },
  {
    role: 'hod',
    label: 'Super Admin / HOD',
    email: 'hod@college.edu',
    desc: 'Department stats & overview',
    icon: Users,
  },
];

export default function Login() {
  const { login, loginAsRole } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('aarav.sharma@college.edu');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const loggedIn = await login(email.trim(), password);
      navigate(ROLE_HOME[loggedIn.role] || '/');
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (role) => {
    setError('');
    setLoading(true);
    try {
      const loggedIn = await loginAsRole(role);
      navigate(ROLE_HOME[loggedIn.role] || '/');
    } catch (err) {
      setError(err.message || 'Quick demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        {/* College Portal Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-600 text-white mb-3">
            <GraduationCap className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Internship Management Portal
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Registration, Verification & Guide Allocation System
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900 mb-1">Sign in to your account</h2>
          <p className="text-xs text-slate-500 mb-5">
            Use your college email address or select a demo role below.
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="College Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@college.edu"
              required
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
            <div className="flex justify-end -mt-2">
              <Link to="/forgot-password" className="text-xs font-medium text-indigo-600 hover:underline">
                Forgot password?
              </Link>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          {/* Quick Role Switcher for Demo (Development Only) */}
          {import.meta.env.DEV && (
            <div className="mt-6 pt-5 border-t border-slate-200">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-3">
                Quick Demo Access (Select Role)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {DEMO_ROLES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.role}
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin(item.role)}
                      className="flex flex-col items-start p-2.5 rounded-lg border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 text-left transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                        <Icon className="w-3.5 h-3.5 text-indigo-600" />
                        <span>{item.label}</span>
                      </div>
                      <span className="text-[11px] text-slate-500 mt-0.5 leading-tight">
                        {item.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <p className="text-center text-xs text-slate-400 mt-6">
          College Department Academic Portal • Academic Year 2025–26
        </p>
      </div>
    </div>
  );
}
