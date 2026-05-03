import { useState } from 'react';
import { getQualityScore } from '../api/client';
import toast from 'react-hot-toast';

const GRADE_COLOR = { A: '#3fb950', B: '#58a6ff', C: '#d29922', D: '#f85149', F: '#f85149' };
const DIM_COLORS = { completeness: '#58a6ff', uniqueness: '#a371f7', consistency: '#d29922', validity: '#3fb950' };

function CircleGauge({ score, grade }) {
  const r = 54;
  const circ = 2 * Math.PI * r;
  const fill = (score / 100) * circ;
  const color = GRADE_COLOR[grade] || '#58a6ff';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#30363d" strokeWidth="10" />
        <circle
          cx="70" cy="70" r={r}
          fill="none" stroke={color} strokeWidth="10"
          strokeDasharray={`${fill} ${circ}`}
          strokeLinecap="round"
          transform="rotate(-90 70 70)"
          style={{ transition: 'stroke-dasharray 0.6s ease' }}
        />
        <text x="70" y="62" textAnchor="middle" fill={color} fontSize="26" fontWeight="700">{score}</text>
        <text x="70" y="82" textAnchor="middle" fill="#8b949e" fontSize="13">/ 100</text>
        <text x="70" y="100" textAnchor="middle" fill={color} fontSize="22" fontWeight="700">{grade}</text>
      </svg>
    </div>
  );
}

function DimBar({ label, score, color, detail }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 12 }}>
        <span style={{ color: 'var(--text-primary)', textTransform: 'capitalize' }}>{label}</span>
        <span style={{ color, fontWeight: 600 }}>{score}%</span>
      </div>
      <div style={{ height: 6, background: '#30363d', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${score}%`, background: color, borderRadius: 3, transition: 'width 0.5s ease' }} />
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{detail}</div>
    </div>
  );
}

export default function QualityScore({ sessionId }) {
  const [score, setScore] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchScore = async () => {
    setLoading(true);
    try {
      const res = await getQualityScore(sessionId);
      setScore(res.data);
    } catch (e) {
      toast.error('Failed to compute quality score');
    } finally {
      setLoading(false);
    }
  };

  if (!sessionId) return <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Upload a dataset first.</div>;

  return (
    <div>
      {!score && !loading && (
        <button className="btn btn-primary btn-full btn-sm" onClick={fetchScore}>
          Compute Quality Score
        </button>
      )}
      {loading && <div style={{ textAlign: 'center', padding: 20 }}><span className="spinner" /></div>}
      {score && (
        <>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
            <CircleGauge score={score.overall} grade={score.grade} />
          </div>
          {['completeness', 'uniqueness', 'consistency', 'validity'].map(dim => (
            <DimBar
              key={dim}
              label={dim}
              score={score[dim]}
              color={DIM_COLORS[dim]}
              detail={score.breakdown[dim]?.detail || ''}
            />
          ))}
          <button className="btn btn-secondary btn-full btn-sm" style={{ marginTop: 8 }} onClick={fetchScore}>
            ↻ Refresh
          </button>
        </>
      )}
    </div>
  );
}
