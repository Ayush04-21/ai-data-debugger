"""
app.py — Flask API for AI Data Debugger
All routes, CORS config, and request handling.
"""
import io
import os
import uuid
import json
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from flask import Flask, request, jsonify, send_file, send_from_directory
from flask_cors import CORS

import session_store as store
import analyzer
import fixer

app = Flask(__name__, static_folder='../frontend/dist', static_url_path='/')
CORS(app, resources={r"/api/*": {"origins": os.environ.get("CORS_ORIGINS", "*")}})

# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #

def _df_preview(df: pd.DataFrame, rows: int = 20) -> dict:
    """Return a JSON-serialisable preview dict."""
    preview_df = df.head(rows).copy()
    # Replace NaN/Inf so JSON serialisation doesn't fail
    preview_df = preview_df.replace([np.inf, -np.inf], None)
    preview_df = preview_df.where(pd.notnull(preview_df), None)
    return {
        "columns": list(df.columns),
        "rows": preview_df.to_dict(orient="records"),
        "total_rows": len(df),
        "total_columns": len(df.columns),
        "dtypes": {col: str(dtype) for col, dtype in df.dtypes.items()},
    }


def _get_session(req) -> tuple:
    """Extract and validate session_id; return (session_id, error_response)."""
    sid = req.args.get("session_id") or (req.get_json(silent=True) or {}).get("session_id")
    if not sid or not store.session_exists(sid):
        return None, (jsonify({"error": "Invalid or missing session_id"}), 400)
    return sid, None


# --------------------------------------------------------------------------- #
# 1. Upload
# --------------------------------------------------------------------------- #

@app.route("/api/upload", methods=["POST"])
def upload():
    """Accept a CSV or Excel file, parse it, create a session, return preview."""
    if "file" not in request.files and "csv_text" not in request.form:
        return jsonify({"error": "No file or text provided"}), 400

    try:
        if "file" in request.files:
            f = request.files["file"]
            filename = f.filename or ""
            if filename.endswith(".csv"):
                df = pd.read_csv(f)
            elif filename.endswith((".xlsx", ".xls")):
                df = pd.read_excel(f)
            else:
                return jsonify({"error": "Unsupported file type. Use CSV or Excel."}), 400
        else:
            raw_text = request.form["csv_text"]
            df = pd.read_csv(io.StringIO(raw_text))
    except Exception as e:
        return jsonify({"error": f"Failed to parse file: {str(e)}"}), 422

    session_id = str(uuid.uuid4())
    store.create_session(session_id, df)

    return jsonify({"session_id": session_id, "preview": _df_preview(df)})


# --------------------------------------------------------------------------- #
# 2. Preview
# --------------------------------------------------------------------------- #

@app.route("/api/preview", methods=["GET"])
def preview():
    sid, err = _get_session(request)
    if err:
        return err
    df = store.get_df(sid)
    return jsonify(_df_preview(df))


# --------------------------------------------------------------------------- #
# 3. Analyze
# --------------------------------------------------------------------------- #

@app.route("/api/analyze", methods=["POST"])
def analyze():
    body = request.get_json(silent=True) or {}
    sid = body.get("session_id") or request.args.get("session_id")
    if not sid or not store.session_exists(sid):
        return jsonify({"error": "Invalid or missing session_id"}), 400

    df = store.get_df(sid)
    try:
        issues = analyzer.detect_issues(df)
        # Assign unique ids for frontend tracking
        for i, issue in enumerate(issues):
            issue["id"] = str(uuid.uuid4())
        return jsonify({"issues": issues})
    except Exception as e:
        return jsonify({"error": f"Analysis failed: {str(e)}"}), 500


# --------------------------------------------------------------------------- #
# 4. Apply Fix
# --------------------------------------------------------------------------- #

FIX_MAP = {
    "fill_missing": lambda df, p: fixer.fill_missing(df, p.get("column"), p.get("strategy", "auto")),
    "remove_duplicates": lambda df, p: fixer.remove_duplicates(df),
    "cap_outliers": lambda df, p: fixer.cap_outliers_iqr(df, p.get("column")),
    "normalize_casing": lambda df, p: fixer.normalize_casing(df, p.get("column"), p.get("case", "lower")),
    "convert_dtype": lambda df, p: fixer.convert_dtype(df, p.get("column"), p.get("target_type", "numeric")),
    "drop_constant_columns": lambda df, p: fixer.drop_constant_columns(df),
    "strip_whitespace": lambda df, p: fixer.strip_whitespace(df, p.get("column")),
    "normalize_dates": lambda df, p: fixer.normalize_dates(df, p.get("column")),
}


@app.route("/api/fix", methods=["POST"])
def fix():
    body = request.get_json(silent=True) or {}
    sid = body.get("session_id")
    if not sid or not store.session_exists(sid):
        return jsonify({"error": "Invalid or missing session_id"}), 400

    fix_action = body.get("fix_action")
    if fix_action not in FIX_MAP:
        return jsonify({"error": f"Unknown fix_action: {fix_action}"}), 400

    df = store.get_df(sid)
    params = body.get("params", {})

    try:
        new_df, fix_summary = FIX_MAP[fix_action](df, params)
    except Exception as e:
        return jsonify({"error": f"Fix failed: {str(e)}"}), 500

    record = {
        "fix_action": fix_action,
        "params": params,
        "summary": fix_summary,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    store.push_df(sid, new_df, record)

    # Generate explanation using pre-written templates
    explanation = analyzer.explain_fix(fix_action, params.get("column", "N/A"))

    return jsonify({
        "message": "Fix applied successfully",
        "fix_summary": fix_summary,
        "explanation": explanation,
        "preview": _df_preview(new_df),
    })


# --------------------------------------------------------------------------- #
# 5. Undo
# --------------------------------------------------------------------------- #

@app.route("/api/undo", methods=["POST"])
def undo():
    body = request.get_json(silent=True) or {}
    sid = body.get("session_id")
    if not sid or not store.session_exists(sid):
        return jsonify({"error": "Invalid or missing session_id"}), 400

    df, record = store.undo(sid)
    if df is None:
        return jsonify({"error": "Nothing to undo"}), 400

    return jsonify({"message": "Undo successful", "undone_fix": record, "preview": _df_preview(df)})


# --------------------------------------------------------------------------- #
# 6. Fix History
# --------------------------------------------------------------------------- #

@app.route("/api/history", methods=["GET"])
def history():
    sid, err = _get_session(request)
    if err:
        return err
    return jsonify({"history": store.get_fix_log(sid)})


# --------------------------------------------------------------------------- #
# 7. Chat
# --------------------------------------------------------------------------- #

@app.route("/api/chat", methods=["POST"])
def chat():
    body = request.get_json(silent=True) or {}
    sid = body.get("session_id")
    question = body.get("question", "").strip()
    if not sid or not store.session_exists(sid):
        return jsonify({"error": "Invalid or missing session_id"}), 400
    if not question:
        return jsonify({"error": "No question provided"}), 400

    df = store.get_df(sid)
    try:
        answer = analyzer.chat_with_data(question, df)
        return jsonify({"answer": answer})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# --------------------------------------------------------------------------- #
# 8. Export
# --------------------------------------------------------------------------- #

@app.route("/api/export/csv", methods=["GET"])
def export_csv():
    sid, err = _get_session(request)
    if err:
        return err
    df = store.get_df(sid)
    buf = io.BytesIO()
    df.to_csv(buf, index=False)
    buf.seek(0)
    return send_file(buf, mimetype="text/csv", download_name="cleaned_dataset.csv", as_attachment=True)


@app.route("/api/export/excel", methods=["GET"])
def export_excel():
    sid, err = _get_session(request)
    if err:
        return err
    df = store.get_df(sid)
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        df.to_excel(writer, index=False)
    buf.seek(0)
    return send_file(buf, mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                     download_name="cleaned_dataset.xlsx", as_attachment=True)


@app.route("/api/report", methods=["GET"])
def report():
    sid, err = _get_session(request)
    if err:
        return err
    log = store.get_fix_log(sid)
    df = store.get_df(sid)
    lines = [
        "# AI Data Debugger — Quality Report",
        f"Generated: {datetime.utcnow().isoformat()}Z",
        f"\n## Dataset Shape\nRows: {len(df)}  Columns: {len(df.columns)}",
        "\n## Applied Fixes",
    ]
    for i, entry in enumerate(log, 1):
        lines.append(f"\n### Fix {i}: {entry['fix_action']}")
        lines.append(f"- Timestamp: {entry['timestamp']}")
        lines.append(f"- Params: {json.dumps(entry['params'])}")
        lines.append(f"- Summary: {json.dumps(entry['summary'])}")

    buf = io.BytesIO("\n".join(lines).encode())
    buf.seek(0)
    return send_file(buf, mimetype="text/markdown", download_name="quality_report.md", as_attachment=True)


# --------------------------------------------------------------------------- #
# 9. Quality Score
# --------------------------------------------------------------------------- #

@app.route("/api/quality_score", methods=["GET"])
def quality_score():
    sid, err = _get_session(request)
    if err:
        return err
    df = store.get_df(sid)
    try:
        score = analyzer.compute_quality_score(df)
        return jsonify(score)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# --------------------------------------------------------------------------- #
# 10. Bias Detection
# --------------------------------------------------------------------------- #

@app.route("/api/bias", methods=["GET"])
def bias_report():
    sid, err = _get_session(request)
    if err:
        return err
    df = store.get_df(sid)
    try:
        report = analyzer.detect_bias(df)
        return jsonify(report)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# --------------------------------------------------------------------------- #
# 11. Versioning
# --------------------------------------------------------------------------- #

@app.route("/api/version/save", methods=["POST"])
def version_save():
    body = request.get_json(silent=True) or {}
    sid = body.get("session_id")
    if not sid or not store.session_exists(sid):
        return jsonify({"error": "Invalid or missing session_id"}), 400
    name = body.get("name", "").strip()
    # Compute quality score for this snapshot
    df = store.get_df(sid)
    try:
        q = analyzer.compute_quality_score(df)
        quality = int(q.get("overall", 0))
    except Exception:
        quality = 0
    version = store.save_version(sid, name, quality)
    if not version:
        return jsonify({"error": "Session not found"}), 404
    return jsonify({"message": "Version saved", "version": version})


@app.route("/api/version/list", methods=["GET"])
def version_list():
    sid, err = _get_session(request)
    if err:
        return err
    return jsonify({"versions": store.list_versions(sid)})


@app.route("/api/version/restore", methods=["POST"])
def version_restore():
    body = request.get_json(silent=True) or {}
    sid = body.get("session_id")
    version_id = body.get("version_id")
    if not sid or not store.session_exists(sid):
        return jsonify({"error": "Invalid or missing session_id"}), 400
    df = store.restore_version(sid, int(version_id))
    if df is None:
        return jsonify({"error": "Version not found"}), 404
    return jsonify({"message": "Version restored", "preview": _df_preview(df)})


# --------------------------------------------------------------------------- #
# 12. Labels / Annotations
# --------------------------------------------------------------------------- #

@app.route("/api/label", methods=["POST"])
def set_label():
    body = request.get_json(silent=True) or {}
    sid = body.get("session_id")
    row_index = body.get("row_index")
    label = body.get("label", "Custom").strip()
    note = body.get("note", "").strip()
    if not sid or not store.session_exists(sid):
        return jsonify({"error": "Invalid or missing session_id"}), 400
    if row_index is None:
        return jsonify({"error": "row_index is required"}), 400
    result = store.set_label(sid, int(row_index), label, note)
    return jsonify({"message": "Label set", "label": result})


@app.route("/api/label", methods=["DELETE"])
def delete_label():
    body = request.get_json(silent=True) or {}
    sid = body.get("session_id")
    row_index = body.get("row_index")
    if not sid or not store.session_exists(sid):
        return jsonify({"error": "Invalid or missing session_id"}), 400
    removed = store.remove_label(sid, int(row_index))
    return jsonify({"message": "Label removed" if removed else "No label found"})


@app.route("/api/labels", methods=["GET"])
def get_labels():
    sid, err = _get_session(request)
    if err:
        return err
    labels = store.get_labels(sid)
    return jsonify({"labels": labels})


# --------------------------------------------------------------------------- #
# 13. Serve React Frontend
# --------------------------------------------------------------------------- #

@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve_frontend(path):
    if path != "" and os.path.exists(os.path.join(app.static_folder, path)):
        return send_from_directory(app.static_folder, path)
    else:
        # Fallback to index.html for React Router
        return send_from_directory(app.static_folder, 'index.html')


if __name__ == "__main__":
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    app.run(debug=debug, host="0.0.0.0", port=int(os.environ.get("PORT", 5000)))
