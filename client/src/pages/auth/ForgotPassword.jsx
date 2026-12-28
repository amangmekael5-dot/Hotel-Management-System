import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, KeyRound, Lock, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { authService } from '../../services/authService';
import { useToast } from '../../context/ToastContext';
import { getApiError } from '../../utils/formatters';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';

export default function ForgotPassword() {
  const toast = useToast();
  const [step, setStep] = useState('request'); // 'request' | 'reset' | 'done'
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [issuedToken, setIssuedToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRequest = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authService.forgotPassword(email);
      toast.success(res.message);
      if (res.resetToken) {
        setIssuedToken(res.resetToken);
        setToken(res.resetToken);
      }
      setStep('reset');
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await authService.resetPassword({ token, password });
      toast.success(res.message);
      setStep('done');
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-obsidian-950">
      <div className="w-full max-w-md card p-7 sm:p-8">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-obsidian-900 mb-5"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>

        {step === 'request' && (
          <>
            <h2 className="text-xl font-bold text-obsidian-950">Forgot Password</h2>
            <p className="text-xs text-neutral-500 mt-1 mb-6">
              Enter your registered email address to generate a secure password reset token.
            </p>
            {error && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
            <form onSubmit={handleRequest} className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                icon={Mail}
                placeholder="you@aureliagrand.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Button type="submit" loading={loading} className="w-full !py-3">
                Send Reset Code
              </Button>
            </form>
          </>
        )}

        {step === 'reset' && (
          <>
            <h2 className="text-xl font-bold text-obsidian-950">Reset Password</h2>
            <p className="text-xs text-neutral-500 mt-1 mb-5">
              Enter your reset token and choose a new secure password.
            </p>
            {issuedToken && (
              <div className="mb-4 rounded-xl border border-gold-300 bg-gold-50 p-3 text-xs text-gold-900">
                <p className="font-semibold">Local Dev Reset Token:</p>
                <code className="block break-all mt-1 text-[11px] bg-white px-2 py-1 rounded border border-gold-200">
                  {issuedToken}
                </code>
              </div>
            )}
            {error && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
            <form onSubmit={handleReset} className="space-y-4">
              <Input
                label="Reset Token"
                icon={KeyRound}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
              />
              <Input
                label="New Password"
                type="password"
                icon={Lock}
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Input
                label="Confirm New Password"
                type="password"
                icon={Lock}
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              <Button type="submit" loading={loading} className="w-full !py-3">
                Update Password
              </Button>
            </form>
          </>
        )}

        {step === 'done' && (
          <div className="text-center py-4 space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-obsidian-950">Password Updated</h2>
            <p className="text-sm text-neutral-500">
              Your password has been securely reset. You can now sign in with your new credentials.
            </p>
            <Link to="/login" className="btn-gold w-full">
              Return to Sign In
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
