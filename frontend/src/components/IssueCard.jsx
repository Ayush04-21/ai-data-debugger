import { applyFix } from '../api/client';
import toast from 'react-hot-toast';

// Map fix_action to a human label
const ACTION_LABELS = {
  fill_missing: 'Fill Missing Values',
  remove_duplicates: 'Remove Duplicates',
  cap_outliers: 'Cap Outliers (IQR)',
  normalize_casing: 'Normalize Casing',
  convert_dtype: 'Convert Data Type',
  drop_constant_columns: 'Drop Constant Columns',
  strip_whitespace: 'Strip Whitespace',
  normalize_dates: 'Normalize Dates',
  manual_review: 'Manual Review Required',
};

export default function IssueCard({ issue, sessionId, onFixed }) {
  const handleFix = async () => {
    if (issue.fix_action === 'manual_review') {
      toast('This issue requires manual review — no automatic fix available.', { icon: 'ℹ️' });
      return;
    }
    const tid = toast.loading('Applying fix...');
    try {
      const params = issue.column ? { column: issue.column } : {};
      const res = await applyFix(sessionId, issue.fix_action, params);
      toast.success('Fix applied!', { id: tid });
      onFixed(res.data);
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Fix failed', { id: tid });
    }
  };

  return (
    <div className={`issue-card ${issue.severity}`}>
      <div className="issue-header">
        <span className={`issue-badge ${issue.severity}`}>
          {issue.severity.toUpperCase()}
        </span>
        <span className="issue-type">{issue.issue_type?.replace(/_/g, ' ')}</span>
        {issue.column && <span className="issue-col">{issue.column}</span>}
      </div>
      <div className="issue-desc">{issue.description}</div>
      <div className="issue-fix">💡 {issue.suggested_fix}</div>
      <div className="issue-footer">
        <span className="affected-count">
          {issue.affected_rows_count != null ? `${issue.affected_rows_count} row(s) affected` : ''}
        </span>
        <button
          className={`btn btn-sm ${issue.fix_action === 'manual_review' ? 'btn-secondary' : 'btn-success'}`}
          onClick={handleFix}
        >
          {issue.fix_action === 'manual_review' ? 'Mark for Review' : `Apply: ${ACTION_LABELS[issue.fix_action] || issue.fix_action}`}
        </button>
      </div>
    </div>
  );
}
