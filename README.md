# 🔬 AI Data Debugger — Dataset Quality Analyzer & Fixer

A full-stack web application that detects and automatically fixes data quality issues in CSV/Excel datasets using **rule-based analysis** (Pandas + NumPy). Runs fully offline — no API key required.

---

## 🚀 Quick Start

### 1. Backend (Flask API)

```bash
cd backend

# Create a virtual environment (recommended)
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux

# Install Python dependencies
pip install -r requirements.txt

# Start the Flask server
python app.py
```

Backend runs at: `http://127.0.0.1:5000`

### 2. Frontend (React + Vite)

```bash
cd frontend

# Install node dependencies (first time only)
npm install

# Start the dev server (proxies /api to Flask automatically)
npm run dev
```

Frontend runs at: `http://localhost:5173`

---

## ✨ Features

| Feature | Description |
|---|---|
| 📁 **Upload** | Drag-and-drop CSV/Excel or click to browse. Or click "Load Demo Dataset" |
| 🔍 **Analysis** | Rule-based detection of missing values, duplicates, outliers, type errors, formatting issues |
| 🎯 **One-Click Fixes** | Apply each fix with a single button click |
| ↩️ **Undo** | Revert the last fix at any time |
| 📊 **Quality Score** | Composite score across 4 dimensions: completeness, uniqueness, consistency, validity |
| 🛡️ **Bias Detection** | Scans for sensitive attributes, gender imbalance, stereotypical language, outcome disparities |
| 🏷️ **Data Labeling** | Tag individual rows with labels (Valid, Review, Remove, Outlier, Duplicate, Bias) |
| 📸 **Versioning** | Save named snapshots of your dataset and restore them at any time |
| 💬 **Chat** | Ask free-form questions about your dataset |
| 📊 **Chart** | See issues broken down by type in a bar chart |
| 📥 **Export** | Download the cleaned dataset as CSV or Excel, plus a Markdown quality report |

---

## 📂 Project Structure

```
ai-data-debugger/
├── backend/
│   ├── app.py             # Flask routes (API endpoints)
│   ├── analyzer.py        # Rule-based issue detection, quality scoring, bias detection
│   ├── fixer.py           # Pandas fix functions (fill, dedup, cap, normalize, etc.)
│   ├── session_store.py   # In-memory session, undo stack, versioning, labels
│   └── requirements.txt   # Python dependencies
└── frontend/
    ├── index.html
    ├── vite.config.js      # Dev proxy config (forwards /api to Flask)
    ├── package.json
    └── src/
        ├── App.jsx         # Main layout & routing
        ├── App.css         # All styles (dark theme)
        ├── main.jsx        # React entry point
        ├── api/client.js   # Axios API client
        └── components/     # 12 React components
```

---

## 🚀 Free Production Deployment (Render.com)

We have configured the application so that the Flask backend automatically serves the built React frontend. This means you only need to host **one** service, which fits perfectly into free tiers.

### 1-Click Deploy on Render (Recommended & Free)
1. Push this repository to your GitHub account.
2. Go to [Render.com](https://render.com) and create a free account.
3. Click **New +** and select **Blueprint**.
4. Connect your GitHub repository.
5. Render will detect the `render.yaml` file automatically and deploy your entire full-stack app as a single free Web Service!

### Manual Local Production Run
If you want to run the production build locally:

```bash
# 1. Build the frontend
cd frontend
npm install
npm run build

# 2. Run the backend with Gunicorn (it will serve the frontend too)
cd ../backend
pip install -r requirements.txt
gunicorn app:app --bind 0.0.0.0:5000 --workers 4
```
Then visit `http://127.0.0.1:5000` in your browser.

### Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5000` | Backend port (Render sets this automatically) |
| `FLASK_DEBUG` | `0` | Set to `1` for dev mode |
| `CORS_ORIGINS` | `*` | Allowed CORS origins (e.g., `https://yourdomain.com`) |

---

## 🧪 Sample Test Data

Click **"Load Demo Dataset"** in the upload screen — it contains 20 rows with:
- Duplicate rows
- Missing values (`age`, `department`)
- Inconsistent casing (`marketing` vs `Marketing` vs `engineering`)
- Outlier salary (`999999`)
- Negative age (`-5`)
- Mixed date formats (`03/12/2019`, `15-Aug-2018`, `2021-03-15`)

---

## 🎤 Key Technical Points

1. **Fully offline**: No external API calls — all analysis uses Pandas + NumPy statistics
2. **Session-based undo stack**: Each fix is pushed to a list; undo pops the last state
3. **4-dimensional quality scoring**: Completeness, uniqueness, consistency, validity (weighted average)
4. **Rule-based preprocessing**: Outlier detection uses IQR, bias detection uses keyword matching + statistical imbalance checks
5. **Production-ready**: Gunicorn support, configurable CORS, environment-based settings
