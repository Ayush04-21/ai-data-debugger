import { useState, useEffect } from 'react';
import { getBiasReport } from '../api/client';
import toast from 'react-hot-toast';

const SEVERITY_STYLE = {
  high: { color: 'var(--red)', bg: 'var(--red-bg)', border: 'rgba(248,81,73,0.3)' },
  medium: { color: 'var(--yellow)', bg: 'var(--yellow-bg)', border: 'rgba(210,153,34,0.3)' },
  low: { color: 'var(--green)', bg: 'var(--green-bg)', border: 'rgba(63,185,80,0.3)' },
};

const RISK_ICONS = { low: '✅', medium: '⚠️', high: '🚨' };
const RISK_COLOR = { low: 'var(--green)', medium: 'var(--yellow)', high: 'var(--red)' };

export default function BiasReport({ sessionId }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState({});

  const fetchReport = async () => {
    setLoading(true);
    try {
      const res = await getBiasReport(sessionId);
      setReport(res.data);
    } catch (e) {
      toast.error('Bias analysis failed');
    } finally {
      setLoading(false);
    }
  };

  if (!sessionId) return <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Upload a dataset first.</div>;

  return (
    <div>
      {!report && !loading && (
        <button className="btn btn-primary btn-full btn-sm" onClick={fetchReport}>
          Run Bias Analysis
        </button>
      )}
      {loading && <div style={{ textAlign: 'center', padding: 20 }}><span className="spinner" /></div>}

      {report && (
        <>
          {/* Risk banner */}
          <div style={{
            padding: '12px 14px',
            borderRadius: 8,
            background: `${RISK_COLOR[report.overall_risk]}20`,
            border: `1px solid ${RISK_COLOR[report.overall_risk]}40`,
            marginBottom: 12,
          }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: RISK_COLOR[report.overall_risk], marginBottom: 4 }}>
              {RISK_ICONS[report.overall_risk]} Overall Risk: {report.overall_risk.toUpperCase()}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
              {report.risk_description}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
              {report.total_findings} finding(s) across {report.categories_checked.length} categories
            </div>
          </div>

          {/* Findings */}
          {report.findings.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)', fontSize: 13 }}>
              ✅ No bias signals detected in this dataset.
            </div>
          ) : (
            report.findings.map((f, i) => {
              const s = SEVERITY_STYLE[f.severity];
              const open = expanded[i];
              return (
                <div key={i} style={{
                  border: `1px solid ${s.border}`,
                  borderLeft: `3px solid ${s.color}`,
                  borderRadius: 8,
                  padding: '10px 12px',
                  marginBottom: 8,
                  background: s.bg,
                  cursor: 'pointer',
                }} onClick={() => setExpanded(e => ({ ...e, [i]: !e[i] }))}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: s.color, background: `${s.color}20`, padding: '2px 7px', borderRadius: 10 }}>
                      {f.severity.toUpperCase()}
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>{f.category}</span>
                    <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>{open ? '▲' : '▼'}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-primary)' }}>{f.finding}</div>

                  {open && (
                    <div style={{ marginTop: 10 }}>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, lineHeight: 1.5 }}>
                        <strong style={{ color: 'var(--text-primary)' }}>Why it matters:</strong> {f.explanation}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--accent)', lineHeight: 1.5 }}>
                        <strong>Recommendation:</strong> {f.recommendation}
                      </div>
                      {f.affected_columns?.length > 0 && (
                        <div style={{ marginTop: 6, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {f.affected_columns.map(c => (
                            <span key={c} style={{ fontSize: 11, background: 'rgba(163,113,247,0.15)', color: 'var(--purple)', padding: '2px 7px', borderRadius: 4, fontFamily: 'monospace' }}>{c}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          <button className="btn btn-secondary btn-full btn-sm" style={{ marginTop: 8 }} onClick={fetchReport}>
            ↻ Refresh
          </button>
        </>
      )}
    </div>
  );
}
