import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileCheck, FileText } from 'lucide-react';
import { getErrorMessage, reportAPI, websiteAPI } from '../services/api';
import { useToast } from '../context/ToastContext';

export const Reports = () => {
  const [websites, setWebsites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSite, setSelectedSite] = useState('');
  const [downloading, setDownloading] = useState('');
  const { addToast } = useToast();

  useEffect(() => {
    websiteAPI
      .getWebsites({ limit: 100, sort: 'name' })
      .then((res) => {
        setWebsites(res.data.websites);
        const firstScanned = res.data.websites.find((w) => w.lastScannedAt) || res.data.websites[0];
        if (firstScanned) setSelectedSite(firstScanned._id);
      })
      .catch((err) => addToast(getErrorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  const site = websites.find((w) => w._id === selectedSite);

  const download = async (type) => {
    setDownloading(type);
    try {
      await (type === 'pdf' ? reportAPI.downloadPdf(selectedSite) : reportAPI.downloadCsv(selectedSite));
      addToast(`${type.toUpperCase()} report downloaded`, 'success');
    } catch (err) {
      addToast(getErrorMessage(err, 'Report download failed'), 'error');
    } finally {
      setDownloading('');
    }
  };

  const ReportCard = ({ type, icon: Icon, title, text, primary }) => (
    <div className="p-6 bg-slate-900/80 rounded-2xl border border-slate-800 flex flex-col justify-between space-y-4">
      <div className="space-y-2">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${primary ? 'bg-red-500/10 border border-red-500/30 text-red-400' : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'}`}>
          <Icon className="w-5 h-5" />
        </div>
        <h3 className="text-base font-bold text-white">{title}</h3>
        <p className="text-xs text-slate-400 leading-relaxed">{text}</p>
      </div>
      <button
        onClick={() => download(type)}
        disabled={!site?.lastScannedAt || Boolean(downloading)}
        className={`w-full py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
          primary ? 'bg-cyber-cyan text-slate-950 hover:bg-cyan-400 shadow-cyber-glow' : 'bg-slate-800 text-white hover:bg-slate-700 border border-slate-700'
        }`}
      >
        <Download className="w-4 h-4" />
        {downloading === type ? 'Preparing...' : `Download ${type.toUpperCase()}`}
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="glass-panel p-6 rounded-3xl border border-cyber-border">
        <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
          Security reports <FileText className="w-5 h-5 text-cyber-cyan" />
        </h1>
        <p className="text-xs text-slate-400 mt-1">Export PDF audit documents and CSV datasets for compliance reporting</p>
      </div>

      <div className="glass-panel p-6 rounded-3xl border border-cyber-border space-y-6">
        {loading ? (
          <p className="text-xs font-mono text-slate-400">Loading websites...</p>
        ) : websites.length === 0 ? (
          <p className="text-xs text-slate-400">
            No websites yet. <Link to="/websites" className="text-cyber-cyan hover:underline">Add a website</Link> and run a scan to generate reports.
          </p>
        ) : (
          <>
            <div className="max-w-md space-y-1">
              <label htmlFor="site" className="text-xs font-mono text-slate-300">
                Website
              </label>
              <select
                id="site"
                value={selectedSite}
                onChange={(e) => setSelectedSite(e.target.value)}
                className="w-full px-4 py-3 bg-slate-900 rounded-2xl border border-slate-800 text-xs text-white focus:outline-none font-mono"
              >
                {websites.map((w) => (
                  <option key={w._id} value={w._id}>
                    {w.websiteName} ({w.websiteURL}){w.lastScannedAt ? '' : ' - not scanned'}
                  </option>
                ))}
              </select>
              {site && !site.lastScannedAt && <p className="text-[11px] text-amber-400 pt-1">Run a scan on this website before exporting a report.</p>}
            </div>

            <div className="grid md:grid-cols-2 gap-6 pt-4 border-t border-slate-800">
              <ReportCard type="pdf" icon={FileText} primary title="Executive PDF audit" text="Score, grade, TLS details, header and DNS compliance, network exposure and itemised findings with remediation steps." />
              <ReportCard type="csv" icon={FileCheck} title="CSV data export" text="Score history for the last 50 scans plus every finding of the latest scan, ready for spreadsheets or SIEM import." />
            </div>
          </>
        )}
      </div>
    </div>
  );
};
