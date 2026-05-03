import { exportCsv, exportExcel, exportReport } from '../api/client';

export default function ExportPanel({ sessionId }) {
  if (!sessionId) return <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Upload a dataset to enable exports.</div>;

  const open = (url) => window.open(url, '_blank');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <button className="btn btn-primary btn-full" onClick={() => open(exportCsv(sessionId))}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Download CSV
      </button>
      <button className="btn btn-secondary btn-full" onClick={() => open(exportExcel(sessionId))}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Download Excel
      </button>
      <button className="btn btn-secondary btn-full" onClick={() => open(exportReport(sessionId))}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
        Quality Report (Markdown)
      </button>
    </div>
  );
}
