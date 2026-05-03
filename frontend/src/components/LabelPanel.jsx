import { useState, useEffect } from 'react';
import { setLabel, removeLabel, getLabels } from '../api/client';
import toast from 'react-hot-toast';

const LABELS = ['Valid', 'Review', 'Remove', 'Outlier', 'Duplicate', 'Bias'];
const LABEL_COLORS = {
  Valid: '#3fb950', Review: '#d29922', Remove: '#f85149',
  Outlier: '#a371f7', Duplicate: '#58a6ff', Bias: '#ff7b72',
};

export default function LabelPanel({ sessionId, preview }) {
  const [labels, setLabels] = useState({});
  const [note, setNote] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    if (!sessionId) return;
    getLabels(sessionId).then(res => {
      // Convert string keys from JSON back to ints
      const normalized = {};
      for (const [k, v] of Object.entries(res.data.labels || {})) {
        normalized[parseInt(k)] = v;
      }
      setLabels(normalized);
    }).catch(() => {});
  }, [sessionId]);

  const handleLabel = async (rowIdx, labelName) => {
    try {
      const res = await setLabel(sessionId, rowIdx, labelName, note);
      setLabels(l => ({ ...l, [rowIdx]: res.data.label }));
      toast.success(`Row ${rowIdx} labelled as "${labelName}"`);
      setNote('');
    } catch (e) {
      toast.error('Failed to set label');
    }
  };

  const handleRemove = async (rowIdx) => {
    try {
      await removeLabel(sessionId, rowIdx);
      setLabels(l => { const nl = { ...l }; delete nl[rowIdx]; return nl; });
      toast.success(`Label removed from row ${rowIdx}`);
    } catch (e) {
      toast.error('Failed to remove label');
    }
  };

  if (!sessionId || !preview) return (
    <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Upload a dataset first.</div>
  );

  const { rows, columns } = preview;
  const labelCounts = {};
  Object.values(labels).forEach(l => { labelCounts[l.label] = (labelCounts[l.label] || 0) + 1; });

  const filteredRows = filter === 'all' ? rows.map((r, i) => ({ row: r, idx: i }))
    : rows.map((r, i) => ({ row: r, idx: i })).filter(({ idx }) => labels[idx]?.label === filter);

  return (
    <div>
      {/* Summary chips */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
        <button
          className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >All ({rows.length})</button>
        {LABELS.map(l => (
          <button
            key={l}
            className={`filter-tab ${filter === l ? 'active' : ''}`}
            style={filter === l ? { background: LABEL_COLORS[l], color: '#000', borderColor: LABEL_COLORS[l] } : {}}
            onClick={() => setFilter(l)}
          >
            {l} {labelCounts[l] ? `(${labelCounts[l]})` : ''}
          </button>
        ))}
      </div>

      {/* Note field */}
      <div style={{ marginBottom: 10 }}>
        <input
          style={{ width: '100%', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text-primary)', padding: '6px 10px', fontSize: 12, outline: 'none', boxSizing: 'border-box' }}
          placeholder="Optional note for next label action..."
          value={note}
          onChange={e => setNote(e.target.value)}
        />
      </div>

      {/* Table */}
      <div className="table-wrapper" style={{ maxHeight: 400, overflowY: 'auto' }}>
        <table>
          <thead>
            <tr>
              <th>#</th>
              {columns.slice(0, 4).map(c => <th key={c}>{c}</th>)}
              <th>Label</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.slice(0, 50).map(({ row, idx }) => {
              const existing = labels[idx];
              return (
                <tr key={idx}>
                  <td style={{ color: 'var(--text-muted)', fontSize: 11 }}>{idx}</td>
                  {columns.slice(0, 4).map(c => (
                    <td key={c} style={{ maxWidth: 80 }}>{row[c] === null ? <span className="null-cell">NULL</span> : String(row[c])}</td>
                  ))}
                  <td>
                    {existing ? (
                      <span style={{ fontSize: 11, fontWeight: 600, color: LABEL_COLORS[existing.label] || '#79c0ff', background: `${LABEL_COLORS[existing.label] || '#79c0ff'}20`, padding: '2px 8px', borderRadius: 10 }}>
                        {existing.label}
                      </span>
                    ) : (
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>—</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                      {LABELS.map(l => (
                        <button
                          key={l}
                          className="btn btn-sm"
                          style={{ padding: '2px 7px', fontSize: 10, background: `${LABEL_COLORS[l]}18`, color: LABEL_COLORS[l], border: `1px solid ${LABEL_COLORS[l]}40` }}
                          onClick={() => handleLabel(idx, l)}
                          title={l}
                        >
                          {l[0]}
                        </button>
                      ))}
                      {existing && (
                        <button className="btn btn-sm" style={{ padding: '2px 7px', fontSize: 10 }} onClick={() => handleRemove(idx)} title="Clear">✕</button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {filteredRows.length > 50 && (
        <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
          Showing 50 of {filteredRows.length} rows
        </div>
      )}
    </div>
  );
}
