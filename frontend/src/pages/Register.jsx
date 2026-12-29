import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AuthCard, SubmitButton, TextField } from '../components/AuthCard';
import { PasswordField } from '../components/PasswordField';
import { passwordIssues } from '../lib/password';

export const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const issues = passwordIssues(password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (issues.length > 0) return addToast(`Password needs: ${issues.join(', ')}`, 'warning');
    if (password !== confirm) return addToast('Passwords do not match', 'warning');
    setLoading(true);
    const res = await register(name, email, password);
    setLoading(false);
    if (res.success) navigate('/dashboard');
    return undefined;
  };

  return (
    <AuthCard
      title="Create your account"
      subtitle="Start monitoring the security of your websites"
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="text-cyber-cyan font-semibold hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField id="name" label="Full name" icon={User} autoComplete="name" placeholder="Alex Morgan" value={name} onChange={(e) => setName(e.target.value)} minLength={2} />
        <TextField id="email" label="Email address" icon={Mail} type="email" autoComplete="email" placeholder="alex@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField id="password" label="Password" autoComplete="new-password" placeholder="8+ characters, letters and numbers" value={password} onChange={setPassword} showStrength />
        {password && issues.length > 0 && <p className="text-[11px] text-amber-400">Needs: {issues.join(', ')}</p>}
        <PasswordField id="confirm" label="Confirm password" autoComplete="new-password" value={confirm} onChange={setConfirm} />
        <SubmitButton loading={loading} loadingText="Creating account...">
          <span>Create account</span>
          <ArrowRight className="w-4 h-4" />
        </SubmitButton>
      </form>
    </AuthCard>
  );
};
