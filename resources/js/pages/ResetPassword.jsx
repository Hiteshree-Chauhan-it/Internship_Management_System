import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GraduationCap, ArrowLeft, KeyRound, Mail } from 'lucide-react';
import { Button, Input } from '../components/FormFields';
import { api } from '../api';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const initialEmail = searchParams.get('email') || '';
  const initialToken = searchParams.get('token') || '';

  const [step, setStep] = useState(initialToken ? 'reset' : 'request');
  const [email, setEmail] = useState(initialEmail);
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [devTokenNotice, setDevTokenNotice] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestToken = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setDevTokenNotice('');
    setLoading(true);
    try {
      const res = await api.forgotPassword(email.trim());
      setSuccess(res.message);
      if (res.devResetToken) {
        setDevTokenNotice(res.devResetToken);
        setToken(res.devResetToken);
      }
      setStep('reset');
    } catch (err) {
      setError(err.message || 'Could not process password reset request.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      setError('New password must be at least 8 characters long and include both letters and numbers.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.resetPassword({
        email: email.trim(),
        token: token.trim(),
        password,
        confirmPassword,
      });
      setSuccess(res.message);
      setDevTokenNotice('');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message || 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-600 text-white mb-3">
            <GraduationCap className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Account Recovery</h1>
          <p className="text-sm text-slate-500 mt-1">
            Reset your Internship Portal password securely
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6 sm:p-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              {step === 'request' ? (
                <>
                  <Mail className="w-4 h-4 text-indigo-600" />
                  <span>Forgot Password</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4 text-indigo-600" />
                  <span>Set New Password</span>
                </>
              )}
            </h2>
            <button
              type="button"
              onClick={() => {
                setError('');
                setSuccess('');
                setStep(step === 'request' ? 'reset' : 'request');
              }}
              className="text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
            >
              {step === 'request' ? 'Have a reset token?' : 'Request new token'}
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
              {success}
            </div>
          )}

          {devTokenNotice && (
            <div className="mb-4 p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-800 space-y-1">
              <p className="font-semibold">Local Development Reset Token</p>
              <p className="font-mono break-all text-[11px]">{devTokenNotice}</p>
            </div>
          )}

          {step === 'request' ? (
            <form onSubmit={handleRequestToken} className="space-y-4">
              <Input
                label="College Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@college.edu"
                required
              />
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Generating Token...' : 'Request Password Reset'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <Input
                label="College Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@college.edu"
                required
              />
              <Input
                label="Reset Token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your one-time reset token"
                required
              />
              <Input
                label="New Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 chars (letters & numbers)"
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
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Resetting Password...' : 'Reset Password'}
              </Button>
            </form>
          )}

          <div className="mt-5 pt-4 border-t border-slate-200 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-indigo-600"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
