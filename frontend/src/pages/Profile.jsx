import React, { useState } from 'react';
import { Check, Code, Copy, Key, Lock, LogOut, RefreshCw, Save, Trash2, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authAPI, getErrorMessage } from '../services/api';
import { PasswordField } from '../components/PasswordField';
import { passwordIssues } from '../lib/password';

const card = 'glass-panel p-6 rounded-3xl border border-cyber-border space-y-4';
const formatDate = (d) => (d ? new Date(d).toLocaleString() : 'never');

export const Profile = () => {
  const { user, setUser, startSession, clearSession } = useAuth();
  const { addToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const [newKey, setNewKey] = useState('');
  const [keyLoading, setKeyLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const saveName = async (e) => {
    e.preventDefault();
    setSavingName(true);
    try {
      const res = await authAPI.updateProfile({ name });
      setUser(res.data.user);
      addToast('Profile updated', 'success');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setSavingName(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    const issues = passwordIssues(newPassword);
    if (issues.length) return addToast(`New password needs: ${issues.join(', ')}`, 'warning');
    setChangingPassword(true);
    try {
      const res = await authAPI.changePassword({ currentPassword, newPassword });
      startSession(res.data); // server rotated our token
      setCurrentPassword('');
      setNewPassword('');
      addToast(res.data.message, 'success');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setChangingPassword(false);
    }
    return undefined;
  };

  const generateKey = async () => {
    setKeyLoading(true);
    try {
      const res = await authAPI.generateApiKey();
      setNewKey(res.data.apiKey);
      setUser({ ...user, apiKeyPrefix: res.data.prefix, apiKeyCreatedAt: res.data.createdAt, apiKeyLastUsedAt: null });
      addToast('API key generated - copy it now, it will not be shown again', 'success');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setKeyLoading(false);
    }
  };

  const revokeKey = async () => {
    setKeyLoading(true);
    try {
      await authAPI.revokeApiKey();
      setNewKey('');
      setUser({ ...user, apiKeyPrefix: null, apiKeyCreatedAt: null, apiKeyLastUsedAt: null });
      addToast('API key revoked', 'info');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setKeyLoading(false);
    }
  };

  const copyKey = async () => {
    await navigator.clipboard.writeText(newKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const logoutAll = async () => {
    try {
      await authAPI.logoutAll();
      clearSession();
      addToast('Signed out of all sessions', 'info');
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="glass-panel p-6 rounded-3xl border border-cyber-border">
        <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
          Account settings <User className="w-5 h-5 text-cyber-cyan" />
        </h1>
        <p className="text-xs text-slate-400 mt-1">Manage your profile, password, sessions and developer API access</p>
      </div>

      {/* Profile */}
      <div className={card}>
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyber-cyan to-indigo-600 flex items-center justify-center font-extrabold text-2xl text-white shadow-cyber-glow">
            {user?.name?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">{user?.name}</h2>
            <p className="text-xs text-slate-400 font-mono">{user?.email}</p>
            <span
              className={`inline-block mt-1 px-2.5 py-0.5 rounded text-[10px] font-mono uppercase font-bold ${
                user?.role === 'admin' ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' : 'bg-blue-500/20 text-blue-300'
              }`}
            >
              {user?.role}
            </span>
          </div>
        </div>
        <form onSubmit={saveName} className="flex gap-3 items-end max-w-md">
          <div className="flex-1 space-y-1">
            <label htmlFor="name" className="text-xs font-mono text-slate-300">
              Display name
            </label>
            <input
              id="name"
              value={name}
              minLength={2}
              maxLength={80}
              required
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2.5 bg-slate-900 rounded-xl border border-slate-800 text-xs text-white focus:outline-none focus:border-cyber-cyan"
            />
          </div>
          <button
            disabled={savingName || name === user?.name}
            className="px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-40"
          >
            <Save className="w-4 h-4" /> Save
          </button>
        </form>
      </div>

      {/* API key */}
      <div className={card}>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Code className="w-4 h-4 text-cyber-cyan" /> Developer API key
          </h3>
          <span className="text-[10px] text-emerald-400 font-bold font-mono">X-API-Key header</span>
        </div>
        <p className="text-slate-400 text-xs">
          Trigger scans from CI/CD pipelines. Keys are stored hashed - the full key is only shown once when generated.
        </p>

        {newKey && (
          <div className="p-3 bg-slate-950 rounded-xl border border-emerald-500/40 flex items-center justify-between gap-3">
            <span className="text-cyber-cyan font-mono text-xs break-all">{newKey}</span>
            <button onClick={copyKey} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 text-xs flex items-center gap-1.5 shrink-0 font-bold">
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        )}

        {user?.apiKeyPrefix ? (
          <div className="space-y-3">
            <div className="grid sm:grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <span className="block text-[10px] text-slate-500">KEY</span>
                <span className="text-white">{user.apiKeyPrefix}••••••</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <span className="block text-[10px] text-slate-500">CREATED</span>
                <span className="text-white">{formatDate(user.apiKeyCreatedAt)}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <span className="block text-[10px] text-slate-500">LAST USED</span>
                <span className="text-white">{formatDate(user.apiKeyLastUsedAt)}</span>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={generateKey} disabled={keyLoading} className="px-3 py-2 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 rounded-xl flex items-center gap-1.5 font-bold text-xs">
                <RefreshCw className={`w-3.5 h-3.5 ${keyLoading ? 'animate-spin' : ''}`} /> Rotate key
              </button>
              <button onClick={revokeKey} disabled={keyLoading} className="px-3 py-2 bg-red-950/40 border border-red-500/40 hover:bg-red-900/60 text-red-300 rounded-xl flex items-center gap-1.5 font-bold text-xs">
                <Trash2 className="w-3.5 h-3.5" /> Revoke
              </button>
            </div>
          </div>
        ) : (
          <button onClick={generateKey} disabled={keyLoading} className="px-4 py-2.5 bg-cyber-cyan text-slate-950 rounded-xl font-bold text-xs flex items-center gap-2 hover:bg-cyan-400 shadow-cyber-glow disabled:opacity-50">
            <Key className="w-4 h-4" /> {keyLoading ? 'Generating...' : 'Generate API key'}
          </button>
        )}

        <pre className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px] font-mono text-slate-400 overflow-x-auto">
{`curl -X POST ${window.location.origin}/api/scans \\
  -H "X-API-Key: <your key>" -H "Content-Type: application/json" \\
  -d '{"websiteId":"<website id>"}'`}
        </pre>
      </div>

      {/* Password */}
      <div className={card}>
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Lock className="w-4 h-4 text-cyber-cyan" /> Change password
        </h3>
        <form onSubmit={changePassword} className="space-y-4 max-w-md">
          <PasswordField id="current" label="Current password" autoComplete="current-password" value={currentPassword} onChange={setCurrentPassword} />
          <PasswordField id="new" label="New password" autoComplete="new-password" value={newPassword} onChange={setNewPassword} showStrength />
          <button type="submit" disabled={changingPassword} className="px-5 py-2.5 rounded-xl bg-cyber-cyan text-slate-950 font-bold text-xs hover:bg-cyan-400 shadow-cyber-glow disabled:opacity-50">
            {changingPassword ? 'Updating...' : 'Update password'}
          </button>
          <p className="text-[11px] text-slate-500">Changing your password signs out every other session.</p>
        </form>
      </div>

      {/* Sessions */}
      <div className={card}>
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <LogOut className="w-4 h-4 text-amber-400" /> Sessions
        </h3>
        <p className="text-xs text-slate-400">Last sign-in: {formatDate(user?.lastLoginAt)}</p>
        <button onClick={logoutAll} className="px-4 py-2.5 rounded-xl bg-amber-950/30 border border-amber-500/40 text-amber-300 font-bold text-xs hover:bg-amber-900/40">
          Sign out of all devices
        </button>
      </div>
    </div>
  );
};
