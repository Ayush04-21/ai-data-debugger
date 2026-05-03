"""
session_store.py
Manages in-memory dataset state per session.
Now includes:
  - Undo stack (history of DataFrames)
  - Named versioning (save/restore snapshots)
  - Row-level annotations / labels
"""
from datetime import datetime, timezone

# sessions = {
#   session_id: {
#     "history": [df, ...],        # undo stack
#     "fix_log": [...],            # applied fix records
#     "versions": [...],           # named snapshots
#     "labels": { row_idx: {...} } # per-row annotations
#   }
# }
sessions = {}


def create_session(session_id: str, df):
    sessions[session_id] = {
        "history": [df.copy()],
        "fix_log": [],
        "versions": [],
        "labels": {},
    }


def get_df(session_id: str):
    if session_id not in sessions:
        return None
    return sessions[session_id]["history"][-1]


def push_df(session_id: str, df, fix_record: dict):
    sessions[session_id]["history"].append(df.copy())
    sessions[session_id]["fix_log"].append(fix_record)


def undo(session_id: str):
    sess = sessions.get(session_id)
    if not sess or len(sess["history"]) <= 1:
        return None, None
    sess["history"].pop()
    record = sess["fix_log"].pop() if sess["fix_log"] else None
    return sess["history"][-1], record


def get_fix_log(session_id: str):
    return sessions.get(session_id, {}).get("fix_log", [])


# ── Versioning ─────────────────────────────────────────────────────────────

def save_version(session_id: str, name: str, quality_score: int) -> dict:
    """Save the current DataFrame as a named version snapshot."""
    sess = sessions.get(session_id)
    if not sess:
        return None
    df = sess["history"][-1]
    version = {
        "version_id": len(sess["versions"]) + 1,
        "name": name or f"Version {len(sess['versions']) + 1}",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "rows": len(df),
        "columns": len(df.columns),
        "quality_score": quality_score,
        "fixes_applied": len(sess["fix_log"]),
        "df_snapshot": df.copy(),  # deep copy of current state
    }
    sess["versions"].append(version)
    return {k: v for k, v in version.items() if k != "df_snapshot"}


def list_versions(session_id: str) -> list:
    """Return list of saved versions (without the heavy df_snapshot)."""
    sess = sessions.get(session_id)
    if not sess:
        return []
    return [
        {k: v for k, v in ver.items() if k != "df_snapshot"}
        for ver in sess["versions"]
    ]


def restore_version(session_id: str, version_id: int):
    """Restore the dataset to a specific version. Returns the restored df."""
    sess = sessions.get(session_id)
    if not sess:
        return None
    for ver in sess["versions"]:
        if ver["version_id"] == version_id:
            restored_df = ver["df_snapshot"].copy()
            sess["history"].append(restored_df)
            sess["fix_log"].append({
                "fix_action": "version_restore",
                "params": {"version_id": version_id, "version_name": ver["name"]},
                "summary": {"restored_from": ver["name"]},
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })
            return restored_df
    return None


# ── Labels / Annotations ────────────────────────────────────────────────────

LABEL_COLORS = {
    "Valid": "#3fb950",
    "Review": "#d29922",
    "Remove": "#f85149",
    "Outlier": "#a371f7",
    "Duplicate": "#58a6ff",
    "Bias": "#ff7b72",
    "Custom": "#79c0ff",
}


def set_label(session_id: str, row_index: int, label: str, note: str = ""):
    """Add or update a label/annotation for a specific row."""
    sess = sessions.get(session_id)
    if not sess:
        return None
    sess["labels"][row_index] = {
        "row_index": row_index,
        "label": label,
        "note": note,
        "color": LABEL_COLORS.get(label, "#79c0ff"),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    return sess["labels"][row_index]


def remove_label(session_id: str, row_index: int):
    """Remove the label from a row."""
    sess = sessions.get(session_id)
    if not sess:
        return False
    return sess["labels"].pop(row_index, None) is not None


def get_labels(session_id: str) -> dict:
    return sessions.get(session_id, {}).get("labels", {})


def session_exists(session_id: str):
    return session_id in sessions
