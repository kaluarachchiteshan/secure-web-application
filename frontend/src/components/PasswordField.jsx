import React, { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { passwordStrength } from '../lib/password';

const COLORS = ['bg-red-500', 'bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-emerald-500', 'bg-emerald-400'];

export const PasswordField = ({ label, value, onChange, placeholder = '••••••••', showStrength = false, autoComplete, id }) => {
  const [visible, setVisible] = useState(false);
  const strength = passwordStrength(value);

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-xs font-mono text-slate-300">
        {label}
      </label>
      <div className="flex items-center gap-2 px-3 py-2.5 bg-slate-900/80 rounded-xl border border-slate-800 focus-within:border-cyber-cyan transition-colors">
        <Lock className="w-4 h-4 text-slate-400" />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent text-xs text-white focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="text-slate-500 hover:text-slate-300"
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {showStrength && value && (
        <div className="flex items-center gap-2 pt-1">
          <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div className={`h-full ${COLORS[strength.score]} transition-all`} style={{ width: `${(strength.score / 5) * 100}%` }} />
          </div>
          <span className="text-[10px] font-mono text-slate-400 w-16 text-right">{strength.label}</span>
        </div>
      )}
    </div>
  );
};
