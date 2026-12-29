import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { authAPI, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { AuthCard, SubmitButton } from '../components/AuthCard';
import { PasswordField } from '../components/PasswordField';
import { passwordIssues } from '../lib/password';

export const ResetPassword = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const issues = passwordIssues(password);
    if (issues.length) return addToast(`Password needs: ${issues.join(', ')}`, 'warning');
    if (password !== confirm) return addToast('Passwords do not match', 'warning');

    setLoading(true);
    try {
      const res = await authAPI.resetPassword({ token, newPassword: password });
      addToast(res.data.message, 'success');
      navigate('/login');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
    return undefined;
  };

  return (
    <AuthCard
      title="Choose a new password"
      footer={
        <Link to="/forgot-password" className="text-cyber-cyan hover:underline">
          Request a new link
        </Link>
      }
    >
      {!token ? (
        <p className="text-xs text-red-300 text-center">This reset link is missing its token.</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <PasswordField id="password" label="New password" autoComplete="new-password" value={password} onChange={setPassword} showStrength />
          <PasswordField id="confirm" label="Confirm new password" autoComplete="new-password" value={confirm} onChange={setConfirm} />
          <SubmitButton loading={loading} loadingText="Saving...">
            <KeyRound className="w-4 h-4" />
            <span>Reset password</span>
          </SubmitButton>
        </form>
      )}
    </AuthCard>
  );
};
