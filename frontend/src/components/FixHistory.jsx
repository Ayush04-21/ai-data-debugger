import { undoFix } from '../api/client';
import toast from 'react-hot-toast';

const ACTION_ICONS = { fill_missing: '🩹', remove_duplicates: '🗑️', cap_outliers: '📊', normalize_casing: '🔡', convert_dtype: '🔄', drop_constant_columns: '📉', strip_whitespace: '✂️', normalize_dates: '📅' };

export default function FixHistory({ history, sessionId, onUndo }) {
  const handleUndo = async () => {
    const tid = toast.loading('Undoing last fix...');
    try {
      const res = await undoFix(sessionId);
      toast.success('Undo successful!', { id: tid });
      onUndo(res.data);
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Nothing to undo', { id: tid });
    }
  };

  if (!history || history.length === 0) {
    return (
      <div style={{ color: 'var(--text-muted)', fontSize: 12, textAlign: 'center', padding: '16px 0' }}>
        No fixes applied yet.
      </div>
    );
  }

  return (
    <div>
      {[...history].reverse().map((item, i) => (
        <div className="history-item" key={i}>
          <div className="fix-name">{ACTION_ICONS[item.fix_action] || '🔧'} {item.fix_action.replace(/_/g, ' ')}</div>
          <div className="fix-time">{new Date(item.timestamp).toLocaleTimeString()}</div>
          {item.params?.column && <div className="fix-detail">Column: {item.params.column}</div>}
          {item.summary?.rows_affected != null && <div className="fix-detail">Rows affected: {item.summary.rows_affected}</div>}
          {item.summary?.rows_removed != null && <div className="fix-detail">Rows removed: {item.summary.rows_removed}</div>}
        </div>
      ))}
      <button className="btn btn-danger btn-sm btn-full" style={{ marginTop: 8 }} onClick={handleUndo}>
        ↩ Undo Last Fix
      </button>
    </div>
  );
}
