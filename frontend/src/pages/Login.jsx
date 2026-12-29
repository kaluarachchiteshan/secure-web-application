import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Mail, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AuthCard, SubmitButton, TextField } from '../components/AuthCard';
import { PasswordField } from '../components/PasswordField';

// Demo accounts are created by `npm run seed` in the backend (development only).
const DEMO = {
  user: { email: 'user@secureweb.local', password: 'User@12345' },
  admin: { email: 'admin@secureweb.local', password: 'Admin@12345' },
};
const showDemo = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === 'true';

export const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);
    if (res.success) navigate(location.state?.from || '/dashboard', { replace: true });
  };

  const fillDemo = (type) => {
    setEmail(DEMO[type].email);
    setPassword(DEMO[type].password);
  };

  return (
    <AuthCard
      title="Sign in to SecureWeb"
      subtitle="Access your web application security dashboard"
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/register" className="text-cyber-cyan font-semibold hover:underline">
            Create one
          </Link>
        </>
      }
    >
      {showDemo && (
        <div className="p-3 bg-slate-900/90 rounded-2xl border border-slate-800 space-y-2">
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block text-center font-bold">
            Demo accounts (run <code>npm run seed</code>)
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('user')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium flex items-center justify-center gap-1.5 border border-slate-700"
            >
              <UserCheck className="w-3.5 h-3.5 text-cyber-cyan" /> Analyst
            </button>
            <button
              type="button"
              onClick={() => fillDemo('admin')}
              className="px-3 py-1.5 rounded-xl bg-purple-950/40 hover:bg-purple-900/50 text-purple-300 text-[11px] font-medium flex items-center justify-center gap-1.5 border border-purple-500/30"
            >
              <KeyRound className="w-3.5 h-3.5 text-purple-400" /> Admin
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField
          id="email"
          label="Email address"
          icon={Mail}
          type="email"
          autoComplete="email"
          placeholder="name@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField id="password" label="Password" autoComplete="current-password" value={password} onChange={setPassword} />
        <div className="text-right">
          <Link to="/forgot-password" className="text-[11px] text-cyber-cyan hover:underline">
            Forgot password?
          </Link>
        </div>
        <SubmitButton loading={loading} loadingText="Signing in...">
          <span>Sign in</span>
          <ArrowRight className="w-4 h-4" />
        </SubmitButton>
      </form>
    </AuthCard>
  );
};
