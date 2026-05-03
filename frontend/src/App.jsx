import { useState } from 'react';
import { Toaster } from 'react-hot-toast';
import './App.css';

import UploadZone from './components/UploadZone';
import DataPreview from './components/DataPreview';
import IssuesDashboard from './components/IssuesDashboard';
import SummaryChart from './components/SummaryChart';
import FixHistory from './components/FixHistory';
import ExportPanel from './components/ExportPanel';
import ChatPanel from './components/ChatPanel';
import QualityScore from './components/QualityScore';
import BiasReport from './components/BiasReport';
import VersionPanel from './components/VersionPanel';
import LabelPanel from './components/LabelPanel';
import { analyzeDataset, getHistory } from './api/client';
import toast from 'react-hot-toast';



export default function App() {
  const [sessionId, setSessionId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [issues, setIssues] = useState(null);
  const [fixHistory, setFixHistory] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [explanation, setExplanation] = useState('');
  const [activeView, setActiveView] = useState('preview');
  const [lastFix, setLastFix] = useState(null);

  const handleUpload = (data) => {
    setSessionId(data.session_id);
    setPreview(data.preview);
    setIssues(null);
    setFixHistory([]);
    setExplanation('');
    setLastFix(null);
    setActiveView('preview');
  };

  const handleAnalyze = async () => {
    if (!sessionId) return;
    setAnalyzing(true);
    setIssues(null);
    const tid = toast.loading('Analyzing your dataset…');
    try {
      const res = await analyzeDataset(sessionId);
      setIssues(res.data.issues);
      setActiveView('issues');
      toast.success(`Found ${res.data.issues.length} issue(s)`, { id: tid });
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Analysis failed', { id: tid });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFixed = async (data) => {
    setPreview(data.preview);
    setExplanation(data.explanation || '');
    setLastFix(data.fix_summary);
    // Refresh history
    try {
      const res = await getHistory(sessionId);
      setFixHistory(res.data.history);
    } catch (_) {}
  };

  const handleUndo = async (data) => {
    setPreview(data.preview);
    setExplanation('');
    try {
      const res = await getHistory(sessionId);
      setFixHistory(res.data.history);
    } catch (_) {}
  };

  const issueCount = issues?.length ?? 0;
  const highCount = issues?.filter(i => i.severity === 'high').length ?? 0;

  return (
    <div className="layout">
      <Toaster position="bottom-right" toastOptions={{ style: { background: '#161b22', color: '#e6edf3', border: '1px solid #30363d' } }} />

      {/* ── Topbar ── */}
      <header className="topbar">
        <div className="topbar-logo">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23-.693L5 14.5m14.8.8l1.402 1.402c1 1-2.5 4.5-3.5 3.5L16.3 18.8M5 14.5l-1.402 1.402c-1 1 2.5 4.5 3.5 3.5L8.7 18.3"/></svg>
          AI Data Debugger
        </div>
      </header>

      {/* ── Sidebar ── */}
      <nav className="sidebar">
        <div className="sidebar-section">Dataset</div>
        <button className={`sidebar-item ${activeView === 'preview' ? 'active' : ''}`} onClick={() => setActiveView('preview')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
          Preview
        </button>

        <div className="sidebar-section">Analysis</div>
        <button className={`sidebar-item ${activeView === 'issues' ? 'active' : ''}`} onClick={() => setActiveView('issues')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 9v4M12 17h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>
          Issues
          {issueCount > 0 && <span className={`sidebar-badge ${highCount > 0 ? 'red' : ''}`}>{issueCount}</span>}
        </button>

        <div className="sidebar-section">Actions</div>
        <button
          className="sidebar-item"
          onClick={handleAnalyze}
          disabled={!sessionId || analyzing}
        >
          {analyzing
            ? <span className="spinner" style={{ width: 16, height: 16 }} />
            : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          }
          {analyzing ? 'Analyzing…' : 'Run Analysis'}
        </button>

        <div className="sidebar-section">Quality</div>
        <button className={`sidebar-item ${activeView === 'quality' ? 'active' : ''}`} onClick={() => setActiveView('quality')} disabled={!sessionId}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
          Quality Score
        </button>
        <button className={`sidebar-item ${activeView === 'bias' ? 'active' : ''}`} onClick={() => setActiveView('bias')} disabled={!sessionId}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          Bias Report
        </button>

        <div className="sidebar-section">Versioning</div>
        <button className={`sidebar-item ${activeView === 'versions' ? 'active' : ''}`} onClick={() => setActiveView('versions')} disabled={!sessionId}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M2 12h4M18 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83"/></svg>
          Versions
        </button>

        <div className="sidebar-section">Annotation</div>
        <button className={`sidebar-item ${activeView === 'labels' ? 'active' : ''}`} onClick={() => setActiveView('labels')} disabled={!sessionId}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
          Label / Annotate
        </button>

        <div className="sidebar-section">Fix History</div>
        <div style={{ paddingLeft: 4 }}>
          <FixHistory history={fixHistory} sessionId={sessionId} onUndo={handleUndo} />
        </div>

        <div className="sidebar-section" style={{ marginTop: 'auto' }}>Export</div>
        <button className={`sidebar-item ${activeView === 'export' ? 'active' : ''}`} onClick={() => setActiveView('export')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Export
        </button>
      </nav>

      {/* ── Main Content ── */}
      <main className="main">
        {!sessionId && (
          <div className="card">
            <UploadZone onUpload={handleUpload} />
          </div>
        )}

        {sessionId && activeView === 'preview' && (
          <div className="card">
            <div className="card-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
              Dataset Preview
              <button className="btn btn-secondary btn-sm" style={{ marginLeft: 'auto' }} onClick={() => { setSessionId(null); setPreview(null); setIssues(null); }}>
                Upload New
              </button>
            </div>
            <DataPreview preview={preview} />
          </div>
        )}

        {sessionId && activeView === 'issues' && (
          <>
            {issues && <SummaryChart issues={issues} />}
            <div className="card">
              <div className="card-title">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 9v4M12 17h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>
                Detected Issues
                {analyzing && <span className="spinner" style={{ marginLeft: 8 }} />}
              </div>
              {!issues && !analyzing && (
                <div className="empty-state" style={{ padding: '30px 0' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                  <h3>No analysis yet</h3>
                  <p>Click "Run Analysis" in the sidebar to detect issues using rule-based analysis.</p>
                </div>
              )}
              {issues && (
                <IssuesDashboard issues={issues} sessionId={sessionId} onFixed={handleFixed} />
              )}
            </div>
          </>
        )}

        {sessionId && activeView === 'export' && (
          <div className="card">
            <div className="card-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Export Cleaned Dataset
            </div>
            <div className="section-sub" style={{ marginBottom: 16 }}>
              {fixHistory.length} fix(es) applied · {preview?.total_rows} rows · {preview?.total_columns} columns
            </div>
            <ExportPanel sessionId={sessionId} />
          </div>
        )}

        {sessionId && activeView === 'quality' && (
          <div className="card">
            <div className="card-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
              Dataset Quality Score
            </div>
            <div className="section-sub" style={{ marginBottom: 12 }}>Computed across 4 dimensions: completeness, uniqueness, consistency, and validity.</div>
            <QualityScore sessionId={sessionId} />
          </div>
        )}

        {sessionId && activeView === 'bias' && (
          <div className="card">
            <div className="card-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              Bias Detection Report
            </div>
            <div className="section-sub" style={{ marginBottom: 12 }}>Scans for sensitive attributes, gender imbalance, stereotypical language, and outcome disparities.</div>
            <BiasReport sessionId={sessionId} />
          </div>
        )}

        {sessionId && activeView === 'versions' && (
          <div className="card">
            <div className="card-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M2 12h4M18 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83"/></svg>
              Dataset Versions
            </div>
            <div className="section-sub" style={{ marginBottom: 12 }}>Save named snapshots of your dataset and restore them at any time.</div>
            <VersionPanel sessionId={sessionId} onRestore={(p) => setPreview(p)} />
          </div>
        )}

        {sessionId && activeView === 'labels' && (
          <div className="card">
            <div className="card-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
              Data Labeling & Annotation
            </div>
            <div className="section-sub" style={{ marginBottom: 12 }}>Tag each row with a label (Valid, Review, Remove, Outlier, Duplicate, Bias) and optional notes.</div>
            <LabelPanel sessionId={sessionId} preview={preview} />
          </div>
        )}
      </main>

      {/* ── Right Panel ── */}
      <aside className="right-panel">
        {/* AI Explanation */}
        {explanation && (
          <div className="card">
            <div className="card-title">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a10 10 0 110 20A10 10 0 0112 2z"/><path d="M12 8v4l3 3"/></svg>
              AI Explanation
            </div>
            <div className="explanation-box">{explanation}</div>
          </div>
        )}

        {/* Last fix summary */}
        {lastFix && (
          <div className="card">
            <div className="card-title">Last Fix Summary</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.7 }}>
              {Object.entries(lastFix).map(([k, v]) => (
                <div key={k}><span style={{ color: 'var(--text-primary)' }}>{k.replace(/_/g, ' ')}:</span> {String(v)}</div>
              ))}
            </div>
          </div>
        )}

        {/* Chat */}
        <div className="card" style={{ flex: 1 }}>
          <div className="card-title">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
            Chat with Your Data
          </div>
          <ChatPanel sessionId={sessionId} />
        </div>
      </aside>
    </div>
  );
}
