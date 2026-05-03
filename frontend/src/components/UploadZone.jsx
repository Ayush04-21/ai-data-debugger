import { useRef, useState } from 'react';
import { uploadFile, uploadText } from '../api/client';
import toast from 'react-hot-toast';

const DEMO_CSV = `name,age,salary,department,join_date
Alice,28,72000,Engineering,2021-03-15
Bob,34,85000,marketing,2020-01-10
ALICE,28,72000,Engineering,2021-03-15
Charlie,,91000,Engineering,03/12/2019
Diana,27,62000,HR,2022-07-22
Eve,45,115000,Engineering,15-Aug-2018
Frank,29,68000,   ,2021-11-01
Grace,31,73000,Marketing,2020-09-14
Hank,-5,55000,HR,2023-02-28
Iris,38,999999,Engineering,2019-04-30
Jack,26,67000,marketing,2022-03-18
Karen,41,88000,HR,2020-12-05
Leo,33,78000,Engineering,2021-06-19
Mia,29,71000,engineering,2022-01-11
Nina,52,102000,Management,2017-08-23
Oscar,30,69000,Engineering,2021-09-07
Paula,28,72000,Marketing,2023-05-16
Quinn,35,81000,Engineering,2020-07-30
Rachel,,76000,HR,2021-04-12
Sam,40,93000,Management,2018-03-01`;

export default function UploadZone({ onUpload }) {
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef();

  const handleUpload = async (file) => {
    setLoading(true);
    const tid = toast.loading('Parsing dataset...');
    try {
      const res = await uploadFile(file);
      toast.success('Dataset uploaded!', { id: tid });
      onUpload(res.data);
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Upload failed', { id: tid });
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setLoading(true);
    const tid = toast.loading('Loading demo dataset...');
    try {
      const res = await uploadText(DEMO_CSV);
      toast.success('Demo dataset loaded!', { id: tid });
      onUpload(res.data);
    } catch (e) {
      toast.error('Failed to load demo', { id: tid });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="section-title">Upload Dataset</div>
      <div className="section-sub">CSV or Excel (.xlsx) up to 10 MB</div>
      <div
        className={`upload-zone ${dragging ? 'drag-over' : ''}`}
        onClick={() => inputRef.current.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) handleUpload(f); }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"/></svg>
        <p>Drop CSV / Excel file here</p>
        <span>or click to browse</span>
        <input ref={inputRef} type="file" accept=".csv,.xlsx,.xls" onChange={(e) => { if (e.target.files[0]) handleUpload(e.target.files[0]); }} />
      </div>

      <div style={{ marginTop: 12, textAlign: 'center' }}>
        {loading ? <span className="spinner" /> : (
          <button className="demo-link" onClick={handleDemo}>
            Load Demo Dataset (20 rows with intentional issues)
          </button>
        )}
      </div>
    </div>
  );
}
