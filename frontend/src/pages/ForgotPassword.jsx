import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Send } from 'lucide-react';
import { authAPI, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { AuthCard, SubmitButton, TextField } from '../components/AuthCard';

export const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState('');
  const { addToast } = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authAPI.forgotPassword(email);
      setSent(true);
      setDevToken(res.data.devResetToken || '');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Reset your password"
      subtitle="We'll send you a link to choose a new password"
      footer={
        <Link to="/login" className="text-cyber-cyan font-semibold hover:underline">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-3 text-xs text-slate-300">
          <p>If an account exists for <span className="font-mono text-white">{email}</span>, reset instructions are on their way.</p>
          {devToken && (
            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 space-y-2">
              <p className="text-amber-300 font-bold">Development mode</p>
              <p className="text-amber-200/80">No e-mail service is configured, so the reset link is shown here:</p>
              <Link to={`/reset-password?token=${encodeURIComponent(devToken)}`} className="text-cyber-cyan underline break-all">
                Open reset link
              </Link>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <TextField id="email" label="Email address" icon={Mail} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <SubmitButton loading={loading} loadingText="Sending...">
            <Send className="w-4 h-4" />
            <span>Send reset link</span>
          </SubmitButton>
        </form>
      )}
    </AuthCard>
  );
};
