import { useState } from 'react';
import IssueCard from './IssueCard';

const FILTER_TABS = ['all', 'high', 'medium', 'low'];

export default function IssuesDashboard({ issues, sessionId, onFixed }) {
  const [filter, setFilter] = useState('all');

  if (!issues) return null;

  const filtered = filter === 'all' ? issues : issues.filter(i => i.severity === filter);
  const counts = { all: issues.length, high: 0, medium: 0, low: 0 };
  issues.forEach(i => { if (counts[i.severity] !== undefined) counts[i.severity]++; });

  return (
    <div>
      <div className="filter-tabs">
        {FILTER_TABS.map(tab => (
          <button
            key={tab}
            className={`filter-tab ${tab} ${filter === tab ? 'active' : ''}`}
            onClick={() => setFilter(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)} ({counts[tab]})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          <h3>No issues in this category</h3>
          <p>Try a different severity filter.</p>
        </div>
      ) : (
        <div className="issues-list">
          {filtered.map(issue => (
            <IssueCard
              key={issue.id}
              issue={issue}
              sessionId={sessionId}
              onFixed={onFixed}
            />
          ))}
        </div>
      )}
    </div>
  );
}
