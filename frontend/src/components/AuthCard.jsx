import React from 'react';
import { Shield } from 'lucide-react';

export const AuthCard = ({ title, subtitle, children, footer }) => (
  <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center py-10 px-4">
    <div className="w-full max-w-md glass-panel p-8 rounded-3xl border border-cyber-border shadow-2xl space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyber-cyan to-blue-600 p-0.5 mx-auto flex items-center justify-center shadow-cyber-glow">
          <div className="w-full h-full bg-[#070b15] rounded-[14px] flex items-center justify-center">
            <Shield className="w-6 h-6 text-cyber-cyan" />
          </div>
        </div>
        <h2 className="text-2xl font-extrabold text-white tracking-tight">{title}</h2>
        {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
      </div>
      {children}
      {footer && <div className="text-center text-xs text-slate-400 pt-2 border-t border-cyber-border">{footer}</div>}
    </div>
  </div>
);

export const TextField = ({ id, label, icon: Icon, ...props }) => (
  <div className="space-y-1">
    <label htmlFor={id} className="text-xs font-mono text-slate-300">
      {label}
    </label>
    <div className="flex items-center gap-2 px-3 py-2.5 bg-slate-900/80 rounded-xl border border-slate-800 focus-within:border-cyber-cyan transition-colors">
      {Icon && <Icon className="w-4 h-4 text-slate-400" />}
      <input id={id} required className="w-full bg-transparent text-xs text-white focus:outline-none" {...props} />
    </div>
  </div>
);

export const SubmitButton = ({ loading, children, loadingText }) => (
  <button
    type="submit"
    disabled={loading}
    className="w-full py-3 rounded-xl bg-cyber-cyan text-slate-950 font-bold text-xs flex items-center justify-center gap-2 hover:bg-cyan-400 transition-all shadow-cyber-glow disabled:opacity-50 mt-2"
  >
    {loading ? loadingText : children}
  </button>
);
