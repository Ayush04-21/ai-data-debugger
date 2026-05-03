export default function DataPreview({ preview }) {
  if (!preview) return null;
  const { columns, rows, total_rows, total_columns } = preview;

  return (
    <div>
      <div className="stats-bar" style={{ marginBottom: 14 }}>
        <div className="stat-chip"><span className="val">{total_rows.toLocaleString()}</span><span className="lbl">Total Rows</span></div>
        <div className="stat-chip"><span className="val">{total_columns}</span><span className="lbl">Columns</span></div>
        <div className="stat-chip">
          <span className="val">{rows.filter(r => Object.values(r).some(v => v === null)).length}</span>
          <span className="lbl">Rows with Nulls</span>
        </div>
      </div>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>{columns.map(col => <th key={col}>{col}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {columns.map(col => (
                  <td key={col} className={row[col] === null ? 'null-cell' : ''}>
                    {row[col] === null ? 'NULL' : String(row[col])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total_rows > 20 && (
        <div style={{ textAlign: 'center', marginTop: 8, fontSize: 12, color: 'var(--text-muted)' }}>
          Showing 20 of {total_rows.toLocaleString()} rows
        </div>
      )}
    </div>
  );
}
