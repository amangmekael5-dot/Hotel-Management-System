import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Phone, Lock, Crown } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getApiError } from '../../utils/formatters';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';

export default function Register() {
  const { register, branding } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.full_name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await register({
        full_name: form.full_name,
        email: form.email,
        phone: form.phone,
        password: form.password,
      });
      toast.success('Staff account created successfully!');
      navigate('/');
    } catch (err) {
      setError(getApiError(err, 'Registration failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-obsidian-950 relative overflow-hidden">
      <div className="absolute -top-32 right-0 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl pointer-events-none" />
      <div className="w-full max-w-md relative z-10">
        <div className="flex items-center justify-center gap-3 mb-7">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center shadow-gold">
            <Crown className="w-5 h-5 text-obsidian-950" />
          </div>
          <div>
            <p className="font-display text-2xl font-bold text-gold-400 leading-none">{branding.hotel_name}</p>
            <p className="text-[10px] uppercase tracking-[0.22em] text-neutral-400 mt-1">Staff Registration</p>
          </div>
        </div>

        <div className="card p-7 sm:p-8">
          <h2 className="text-xl font-bold text-obsidian-950">Create an account</h2>
          <p className="text-xs text-neutral-500 mt-1 mb-6">
            New accounts receive Receptionist privileges by default.
          </p>

          {error && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Full Name"
              icon={User}
              placeholder="Jane Doe"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              required
            />
            <Input
              label="Email Address"
              type="email"
              icon={Mail}
              placeholder="jane@aureliagrand.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
            <Input
              label="Phone Number"
              icon={Phone}
              placeholder="+1 (555) 234-5678"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <Input
              label="Password"
              type="password"
              icon={Lock}
              placeholder="Minimum 8 characters"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
            <Input
              label="Confirm Password"
              type="password"
              icon={Lock}
              placeholder="Re-enter password"
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
              required
            />
            <Button type="submit" loading={loading} className="w-full !py-3 mt-1">
              Create Account
            </Button>
          </form>

          <p className="text-center text-xs text-neutral-500 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-obsidian-900 hover:text-gold-700 underline decoration-gold-400">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
