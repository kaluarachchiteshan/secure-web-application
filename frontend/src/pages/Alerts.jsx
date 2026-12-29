import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Check, CheckCheck, CheckCircle, EyeOff, Filter, RotateCcw, Trash2 } from 'lucide-react';
import { alertAPI, cleanParams, getErrorMessage } from '../services/api';
import { VulnerabilityBadge } from '../components/VulnerabilityBadge';
import { Pagination } from '../components/Pagination';
import { useToast } from '../context/ToastContext';

const STATUS_STYLE = {
  active: 'bg-red-500/20 text-red-300',
  resolved: 'bg-emerald-500/20 text-emerald-300',
  dismissed: 'bg-slate-500/20 text-slate-300',
};

export const Alerts = () => {
  const [alerts, setAlerts] = useState([]);
  const [summary, setSummary] = useState({ active: 0, resolved: 0, dismissed: 0 });
  const [loading, setLoading] = useState(true);
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('active');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const { addToast } = useToast();

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await alertAPI.getAlerts(cleanParams({ severity, status, page, limit: 15 }));
      setAlerts(res.data.alerts);
      setSummary(res.data.summary);
      setPages(res.data.pages);
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [severity, status, page, addToast]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const run = async (action, successMessage) => {
    try {
      await action();
      addToast(successMessage, 'success');
      fetchAlerts();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    }
  };

  const setFilter = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  const select = 'px-3 py-1.5 bg-slate-900 rounded-xl border border-slate-800 text-white focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="glass-panel p-6 rounded-3xl border border-cyber-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            Alert center <Bell className="w-5 h-5 text-amber-400" />
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Alerts are de-duplicated across scans and auto-resolved when a later scan no longer detects the issue
          </p>
        </div>
        <div className="flex gap-3 text-xs font-mono">
          {Object.entries(summary).map(([key, value]) => (
            <div key={key} className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-center">
              <span className="block text-white font-bold">{value}</span>
              <span className="text-slate-500 text-[10px] uppercase">{key}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="glass-panel p-4 rounded-2xl border border-cyber-border flex flex-wrap items-center gap-4 text-xs font-mono">
        <span className="flex items-center gap-2 text-slate-400">
          <Filter className="w-4 h-4 text-cyber-cyan" /> Filters
        </span>
        <select aria-label="Severity" value={severity} onChange={setFilter(setSeverity)} className={select}>
          <option value="">All severities</option>
          {['Critical', 'High', 'Medium', 'Low'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Status" value={status} onChange={setFilter(setStatus)} className={select}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
        </select>
        {summary.active > 0 && (
          <button
            onClick={() => run(() => alertAPI.bulkUpdate('resolved'), 'All active alerts resolved')}
            className="ml-auto px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 flex items-center gap-1.5"
          >
            <CheckCheck className="w-3.5 h-3.5" /> Resolve all active
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-center py-12 font-mono text-xs text-slate-400">Loading alerts...</div>
      ) : alerts.length === 0 ? (
        <div className="text-center py-16 glass-panel rounded-3xl border border-cyber-border space-y-2">
          <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto" />
          <h3 className="text-base font-bold text-white">No alerts here</h3>
          <p className="text-xs text-slate-400">Nothing matches the current filters.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert._id}
              className={`glass-panel p-5 rounded-2xl border flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
                alert.status !== 'active' ? 'border-slate-800 opacity-70' : alert.severity === 'Critical' ? 'border-red-500/40 shadow-cyber-red' : 'border-cyber-border'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <VulnerabilityBadge severity={alert.severity} />
                  <h4 className="text-sm font-bold text-white">{alert.title}</h4>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${STATUS_STYLE[alert.status]}`}>
                    {alert.status}
                    {alert.autoResolved && ' (auto)'}
                  </span>
                  {alert.occurrences > 1 && <span className="text-[10px] font-mono text-slate-500">×{alert.occurrences}</span>}
                </div>
                <p className="text-xs text-slate-300">{alert.message}</p>
                <p className="text-[10px] text-slate-500 font-mono">
                  {alert.websiteId?.websiteName || 'Deleted website'} • {alert.alertType} • first seen {new Date(alert.createdAt).toLocaleString()} • last seen{' '}
                  {new Date(alert.lastSeenAt || alert.updatedAt).toLocaleString()}
                </p>
              </div>

              <div className="flex items-center gap-2 self-end md:self-center">
                {alert.status === 'active' ? (
                  <>
                    <button
                      onClick={() => run(() => alertAPI.updateStatus(alert._id, 'resolved'), 'Alert resolved')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 text-xs font-mono flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" /> Resolve
                    </button>
                    <button
                      onClick={() => run(() => alertAPI.updateStatus(alert._id, 'dismissed'), 'Alert dismissed')}
                      className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                      title="Dismiss"
                    >
                      <EyeOff className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => run(() => alertAPI.updateStatus(alert._id, 'active'), 'Alert reopened')}
                    className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                    title="Reopen"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => run(() => alertAPI.deleteAlert(alert._id), 'Alert deleted')}
                  className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/30"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          <Pagination page={page} pages={pages} onChange={setPage} />
        </div>
      )}
    </div>
  );
};
