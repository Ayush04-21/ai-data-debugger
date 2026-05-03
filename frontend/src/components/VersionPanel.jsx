import { useState } from 'react';
import { saveVersion, listVersions, restoreVersion } from '../api/client';
import toast from 'react-hot-toast';

const GRADE_COLOR = { A: '#3fb950', B: '#58a6ff', C: '#d29922', D: '#f85149', F: '#f85149' };

export default function VersionPanel({ sessionId, onRestore }) {
  const [versions, setVersions] = useState([]);
  const [name, setName] = useState('');
  const [loaded, setLoaded] = useState(false);

  const load = async () => {
    try {
      const res = await listVersions(sessionId);
      setVersions(res.data.versions);
      setLoaded(true);
    } catch (e) {
      toast.error('Failed to load versions');
    }
  };

  const handleSave = async () => {
    const tid = toast.loading('Saving version...');
    try {
      await saveVersion(sessionId, name.trim() || undefined);
      setName('');
      toast.success('Version saved!', { id: tid });
      await load();
    } catch (e) {
      toast.error('Failed to save version', { id: tid });
    }
  };

  const handleRestore = async (version_id, vname) => {
    if (!window.confirm(`Restore to "${vname}"? Current state will be pushed to undo history.`)) return;
    const tid = toast.loading('Restoring version...');
    try {
      const res = await restoreVersion(sessionId, version_id);
      toast.success('Restored!', { id: tid });
      onRestore(res.data.preview);
    } catch (e) {
      toast.error('Restore failed', { id: tid });
    }
  };

  if (!sessionId) return <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Upload a dataset first.</div>;

  return (
    <div>
      {/* Save current state */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
        <input
          style={{ flex: 1, background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text-primary)', padding: '6px 10px', fontSize: 12, outline: 'none' }}
          placeholder="Version name (optional)"
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleSave(); }}
        />
        <button className="btn btn-primary btn-sm" onClick={handleSave}>Save</button>
      </div>

      {/* Load versions */}
      {!loaded ? (
        <button className="btn btn-secondary btn-full btn-sm" onClick={load}>Show Saved Versions</button>
      ) : versions.length === 0 ? (
        <div style={{ color: 'var(--text-muted)', fontSize: 12, textAlign: 'center', padding: '12px 0' }}>
          No versions saved yet. Click "Save" above to snapshot the current state.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {[...versions].reverse().map(v => (
            <div key={v.version_id} style={{
              background: 'var(--bg-hover)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: '10px 12px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                    v{v.version_id} — {v.name}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    {new Date(v.timestamp).toLocaleString()} · {v.rows} rows · {v.fixes_applied} fix(es)
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {v.quality_score > 0 && (
                    <span style={{
                      fontSize: 13, fontWeight: 700,
                      color: GRADE_COLOR[v.quality_score >= 90 ? 'A' : v.quality_score >= 75 ? 'B' : v.quality_score >= 60 ? 'C' : 'D'],
                    }}>
                      {v.quality_score}%
                    </span>
                  )}
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleRestore(v.version_id, v.name)}
                  >
                    Restore
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
