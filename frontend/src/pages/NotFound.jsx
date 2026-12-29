import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export const NotFound = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="text-center space-y-4">
      <Compass className="w-12 h-12 text-cyber-cyan mx-auto" />
      <h1 className="text-3xl font-extrabold text-white">404 — Page not found</h1>
      <p className="text-xs text-slate-400">The page you are looking for does not exist or has moved.</p>
      <Link to="/" className="inline-block px-4 py-2.5 rounded-xl bg-cyber-cyan text-slate-950 font-bold text-xs">
        Back to home
      </Link>
    </div>
  </div>
);
