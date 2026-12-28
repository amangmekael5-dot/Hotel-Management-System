import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, Crown, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiError } from '../../utils/formatters';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';

export default function Login() {
  const { login, branding } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '', rememberMe: true });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email.trim() || !form.password) {
      setError('Please enter both your email address and password.');
      return;
    }
    setLoading(true);
    try {
      await login(form);
      toast.success('Welcome back!');
      navigate('/');
    } catch (err) {
      setError(getApiError(err, 'Invalid credentials. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (email) => {
    setForm((prev) => ({ ...prev, email, password: 'Admin@123' }));
    setError('');
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-obsidian-950">
      {/* Left luxury brand panel */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-obsidian-950 via-obsidian-900 to-black text-white relative overflow-hidden border-r border-gold-500/20">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-24 w-[28rem] h-[28rem] rounded-full bg-gold-400/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center shadow-gold overflow-hidden">
            <img
              src={branding.logo_url || '/logo.png'}
              alt="logo"
              className="w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
          <div>
            <p className="font-display text-2xl font-bold text-gold-400 leading-none">
              {branding.hotel_name}
            </p>
            <p className="text-[11px] uppercase tracking-[0.25em] text-neutral-400 mt-1">
              {branding.tagline || 'Luxury Hospitality Suite'}
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/10 px-3.5 py-1 text-xs font-medium text-gold-300">
            <Crown className="w-3.5 h-3.5" /> Enterprise Hospitality Operations
          </div>
          <h1 className="font-display text-4xl font-bold leading-tight text-white">
            Seamless Control for <span className="text-gold-400">Refined</span> Guest Experiences.
          </h1>
          <p className="text-neutral-400 text-sm leading-relaxed">
            Orchestrate room inventory, prevent double bookings, track VIP guest stays, record partial
            payments, and export executive PDF & Excel reports — all synchronized live with MySQL.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-6 text-xs text-neutral-500">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-gold-500" /> Role-Based Access Control
          </span>
          <span>Encrypted Bcrypt Auth</span>
        </div>
      </div>

      {/* Right login form */}
      <div className="flex items-center justify-center p-6 sm:p-10 bg-[#F7F7F5]">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center">
              <Crown className="w-5 h-5 text-obsidian-950" />
            </div>
            <span className="font-display text-2xl font-bold text-obsidian-950">{branding.hotel_name}</span>
          </div>

          <div className="card p-7 sm:p-9">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-obsidian-950">Sign in</h2>
              <p className="text-sm text-neutral-500 mt-1">
                Access the hotel management dashboard with your staff credentials.
              </p>
            </div>

            {error && (
              <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                icon={Mail}
                placeholder="admin@aureliagrand.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />

              <Input
                label="Password"
                type="password"
                icon={Lock}
                placeholder="Enter your password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-neutral-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.rememberMe}
                    onChange={(e) => setForm({ ...form, rememberMe: e.target.checked })}
                    className="rounded border-neutral-300 text-gold-600 focus:ring-gold-500"
                  />
                  Remember me
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-gold-700 hover:text-gold-800"
                >
                  Forgot password?
                </Link>
              </div>

              <Button type="submit" loading={loading} className="w-full !py-3 mt-2">
                Sign In to Dashboard
              </Button>
            </form>

            {/* Quick demo account fills */}
            <div className="mt-6 pt-5 border-t border-neutral-200">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-2.5">
                Quick Demo Accounts (password: Admin@123)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Admin', email: 'admin@aureliagrand.com' },
                  { label: 'Manager', email: 'manager@aureliagrand.com' },
                  { label: 'Receptionist', email: 'frontdesk@aureliagrand.com' },
                  { label: 'Accountant', email: 'accounts@aureliagrand.com' },
                ].map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => fillDemo(acc.email)}
                    className="text-xs font-medium px-3 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 hover:border-gold-400 hover:bg-gold-50 text-neutral-700 transition"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-center text-xs text-neutral-500 mt-6">
              Need a staff account?{' '}
              <Link to="/register" className="font-semibold text-obsidian-900 hover:text-gold-700 underline decoration-gold-400">
                Create account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
