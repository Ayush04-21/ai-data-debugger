import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const COLORS = { missing_values: '#f85149', duplicates: '#d29922', outliers: '#a371f7', wrong_dtype: '#58a6ff', inconsistent_formatting: '#e3b341', class_imbalance: '#3fb950', constant_column: '#79c0ff', invalid_values: '#ff7b72' };

export default function SummaryChart({ issues }) {
  if (!issues || issues.length === 0) return null;

  // Aggregate by issue_type
  const counts = {};
  issues.forEach(({ issue_type }) => { counts[issue_type] = (counts[issue_type] || 0) + 1; });
  const data = Object.entries(counts).map(([name, count]) => ({ name: name.replace(/_/g, ' '), count, key: name }));

  return (
    <div className="card">
      <div className="card-title">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>
        Issues by Type
      </div>
      <ResponsiveContainer width="100%" height={160}>
        <BarChart data={data} layout="vertical" margin={{ left: 10, right: 10 }}>
          <XAxis type="number" tick={{ fill: '#8b949e', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" tick={{ fill: '#8b949e', fontSize: 11 }} width={130} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 6 }}
            labelStyle={{ color: '#e6edf3' }}
            itemStyle={{ color: '#8b949e' }}
            cursor={{ fill: 'rgba(88,166,255,0.05)' }}
          />
          <Bar dataKey="count" radius={[0, 4, 4, 0]}>
            {data.map((entry) => <Cell key={entry.key} fill={COLORS[entry.key] || '#58a6ff'} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
