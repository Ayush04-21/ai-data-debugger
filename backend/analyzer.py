"""
analyzer.py — Rule-based dataset analysis (no API key required).
Uses Pandas + NumPy statistics to detect data quality issues.
Chat responses are powered by simple keyword matching + Pandas queries.
"""
import re
import pandas as pd
import numpy as np
import uuid


# ─────────────────────────────────────────────
#  Issue detection (rule-based)
# ─────────────────────────────────────────────

def detect_issues(df: pd.DataFrame) -> list:
    """Scan the DataFrame and return a list of issue dicts."""
    issues = []

    for col in df.columns:
        series = df[col]
        null_count = int(series.isna().sum())
        total = len(df)

        # ── 1. Missing values ──────────────────
        # Also flag whitespace-only strings as missing
        if pd.api.types.is_object_dtype(series):
            blank_count = int(series.astype(str).str.strip().eq("").sum())
            effective_null = null_count + blank_count
        else:
            blank_count = 0
            effective_null = null_count

        if effective_null > 0:
            pct = round(effective_null / total * 100, 1)
            severity = "high" if pct > 20 else "medium" if pct > 5 else "low"
            issues.append({
                "id": str(uuid.uuid4()),
                "issue_type": "missing_values",
                "column": col,
                "description": f"Column '{col}' has {effective_null} missing / blank value(s) ({pct}% of rows).",
                "severity": severity,
                "affected_rows_count": effective_null,
                "suggested_fix": "Fill with mean/median (numeric) or mode (text), or drop rows if too many are missing.",
                "fix_action": "fill_missing",
            })

        # ── 2. Outliers (numeric only, IQR) ───
        if pd.api.types.is_numeric_dtype(series):
            clean = series.dropna()
            if len(clean) > 4:
                q1, q3 = clean.quantile(0.25), clean.quantile(0.75)
                iqr = q3 - q1
                if iqr > 0:
                    lower, upper = q1 - 1.5 * iqr, q3 + 1.5 * iqr
                    outlier_count = int(((clean < lower) | (clean > upper)).sum())
                    if outlier_count > 0:
                        severity = "high" if outlier_count / total > 0.1 else "medium"
                        issues.append({
                            "id": str(uuid.uuid4()),
                            "issue_type": "outliers",
                            "column": col,
                            "description": (
                                f"Column '{col}' has {outlier_count} outlier(s) outside the IQR range "
                                f"[{round(lower,2)}, {round(upper,2)}]. "
                                f"Min={round(float(clean.min()),2)}, Max={round(float(clean.max()),2)}."
                            ),
                            "severity": severity,
                            "affected_rows_count": outlier_count,
                            "suggested_fix": f"Cap values to [{round(lower,2)}, {round(upper,2)}] using IQR clamping.",
                            "fix_action": "cap_outliers",
                        })

            # Invalid numeric values (e.g. negative age)
            if col.lower() in ("age", "years", "experience", "tenure"):
                neg_count = int((clean < 0).sum())
                if neg_count > 0:
                    issues.append({
                        "id": str(uuid.uuid4()),
                        "issue_type": "invalid_values",
                        "column": col,
                        "description": f"Column '{col}' contains {neg_count} negative value(s), which is likely invalid for this field.",
                        "severity": "high",
                        "affected_rows_count": neg_count,
                        "suggested_fix": "Remove rows with negative values or cap them to 0.",
                        "fix_action": "cap_outliers",
                    })

        # ── 3. Inconsistent casing (categorical string columns) ──
        if pd.api.types.is_object_dtype(series):
            non_null = series.dropna().astype(str).str.strip()
            unique_vals = non_null.unique()
            # Detect if same word appears in different cases
            lower_set = set(v.lower() for v in unique_vals)
            if len(lower_set) < len(unique_vals):
                dupes = len(unique_vals) - len(lower_set)
                issues.append({
                    "id": str(uuid.uuid4()),
                    "issue_type": "inconsistent_formatting",
                    "column": col,
                    "description": f"Column '{col}' has {dupes} value(s) that differ only by letter case (e.g., 'Marketing' vs 'marketing' vs 'MARKETING').",
                    "severity": "medium",
                    "affected_rows_count": int(len(non_null)),
                    "suggested_fix": "Normalize all values to lowercase (or title case) for consistency.",
                    "fix_action": "normalize_casing",
                })

            # Detect mixed date formats
            if col.lower() in ("date", "join_date", "created_at", "timestamp", "dob", "birth_date", "start_date", "end_date"):
                date_patterns = [
                    r"\d{4}-\d{2}-\d{2}",     # 2021-03-15
                    r"\d{2}/\d{2}/\d{4}",      # 03/15/2021
                    r"\d{2}-[A-Za-z]{3}-\d{4}" # 15-Aug-2021
                ]
                matched_patterns = set()
                for val in non_null[:100]:  # sample first 100
                    for pat in date_patterns:
                        if re.search(pat, val):
                            matched_patterns.add(pat)
                if len(matched_patterns) > 1:
                    issues.append({
                        "id": str(uuid.uuid4()),
                        "issue_type": "inconsistent_formatting",
                        "column": col,
                        "description": f"Column '{col}' contains mixed date formats (e.g., YYYY-MM-DD and DD/MM/YYYY in the same column).",
                        "severity": "medium",
                        "affected_rows_count": int(len(non_null)),
                        "suggested_fix": "Normalize all dates to a standard format (YYYY-MM-DD).",
                        "fix_action": "normalize_dates",
                    })

            # Whitespace padding
            padded = int(non_null[non_null != non_null.str.strip()].count())
            if padded > 0:
                issues.append({
                    "id": str(uuid.uuid4()),
                    "issue_type": "inconsistent_formatting",
                    "column": col,
                    "description": f"Column '{col}' has {padded} value(s) with leading/trailing whitespace.",
                    "severity": "low",
                    "affected_rows_count": padded,
                    "suggested_fix": "Strip whitespace from all values in this column.",
                    "fix_action": "strip_whitespace",
                })

        # ── 4. Wrong data type (numeric stored as string) ──
        if pd.api.types.is_object_dtype(series):
            non_null_vals = series.dropna().astype(str)
            if len(non_null_vals) > 0:
                numeric_ratio = pd.to_numeric(non_null_vals, errors="coerce").notna().sum() / len(non_null_vals)
                if 0.7 < numeric_ratio < 1.0:
                    bad_count = len(non_null_vals) - int(pd.to_numeric(non_null_vals, errors="coerce").notna().sum())
                    issues.append({
                        "id": str(uuid.uuid4()),
                        "issue_type": "wrong_dtype",
                        "column": col,
                        "description": f"Column '{col}' looks numeric but is stored as text. {bad_count} value(s) cannot be converted.",
                        "severity": "medium",
                        "affected_rows_count": bad_count,
                        "suggested_fix": "Convert this column to a numeric type. Non-numeric values will become NaN.",
                        "fix_action": "convert_dtype",
                    })

        # ── 5. Constant / near-constant columns ──
        if series.dropna().nunique() <= 1:
            issues.append({
                "id": str(uuid.uuid4()),
                "issue_type": "constant_column",
                "column": col,
                "description": f"Column '{col}' has only 1 unique value across all rows — it carries no information.",
                "severity": "low",
                "affected_rows_count": total,
                "suggested_fix": "Drop this column as it adds no value for analysis or ML training.",
                "fix_action": "drop_constant_columns",
            })
        elif pd.api.types.is_object_dtype(series):
            top_pct = series.value_counts(normalize=True).iloc[0] if len(series.dropna()) > 0 else 0
            if top_pct >= 0.95:
                issues.append({
                    "id": str(uuid.uuid4()),
                    "issue_type": "constant_column",
                    "column": col,
                    "description": f"Column '{col}' is nearly constant — one value appears in {round(top_pct*100,1)}% of rows.",
                    "severity": "low",
                    "affected_rows_count": total,
                    "suggested_fix": "Consider dropping this low-variance column.",
                    "fix_action": "drop_constant_columns",
                })

    # ── 6. Duplicate rows (whole dataset) ──
    dup_count = int(df.duplicated().sum())
    if dup_count > 0:
        issues.append({
            "id": str(uuid.uuid4()),
            "issue_type": "duplicates",
            "column": None,
            "description": f"The dataset contains {dup_count} fully duplicate row(s).",
            "severity": "high",
            "affected_rows_count": dup_count,
            "suggested_fix": "Remove duplicate rows, keeping the first occurrence.",
            "fix_action": "remove_duplicates",
        })

    # ── 7. Class imbalance (detect likely target columns) ──
    for col in df.columns:
        series = df[col]
        if pd.api.types.is_object_dtype(series) or pd.api.types.is_integer_dtype(series):
            n_unique = series.nunique()
            if 2 <= n_unique <= 10:
                counts = series.value_counts(normalize=True)
                if counts.iloc[0] > 0.80:
                    majority_label = counts.index[0]
                    majority_pct = round(counts.iloc[0] * 100, 1)
                    issues.append({
                        "id": str(uuid.uuid4()),
                        "issue_type": "class_imbalance",
                        "column": col,
                        "description": (
                            f"Column '{col}' may be a target/label column with class imbalance: "
                            f"'{majority_label}' dominates at {majority_pct}% of rows."
                        ),
                        "severity": "medium",
                        "affected_rows_count": int(counts.iloc[0] * len(df)),
                        "suggested_fix": "Consider oversampling minority classes (SMOTE) or using class-weighted models.",
                        "fix_action": "manual_review",
                    })
                    break  # only flag once

    return issues


# ─────────────────────────────────────────────
#  Fix explanation (pre-written templates)
# ─────────────────────────────────────────────

EXPLANATIONS = {
    "fill_missing": "Filling missing values prevents ML models from crashing or silently dropping rows during training. Use mean/median for numeric data to preserve the overall distribution. Caveat: imputed values introduce artificial data — if too many values are missing (>30%), consider dropping the column instead.",
    "remove_duplicates": "Duplicate rows bias your model by making it see the same examples multiple times, causing overfitting. Removing them ensures each data point contributes equally. Caveat: confirm duplicates are truly identical — sometimes the same event can legitimately appear twice (e.g., two purchases of the same item).",
    "cap_outliers": "Extreme outliers can dominate loss functions and distort model weights. IQR capping limits their impact while keeping all rows (unlike deletion). Caveat: if the outlier is a valid real-world value (e.g., a billionaire's income), capping may reduce your model's ability to handle rare but important cases.",
    "normalize_casing": "Inconsistent casing causes models to treat 'Marketing' and 'marketing' as different categories, inflating the number of unique classes and hurting accuracy. Lowercasing everything is safe in almost all cases. Caveat: for proper nouns where casing carries meaning (e.g., country codes), use title case instead.",
    "convert_dtype": "Storing numeric data as strings prevents any math operations and causes models to treat numbers as categories. Converting to the correct type unlocks sorting, aggregation, and numeric feature engineering. Caveat: values that fail conversion become NaN — check if those failures indicate a deeper data quality issue.",
    "drop_constant_columns": "Columns with a single value provide zero information to a model — they cannot help separate classes or predict outcomes. Removing them reduces dimensionality and speeds up training. Caveat: verify the column isn't constant due to a data pipeline bug that should be fixed upstream.",
    "strip_whitespace": "Leading/trailing whitespace makes string comparisons fail silently — 'Alice ' ≠ 'Alice'. This causes incorrect groupings, failed joins, and inflated unique value counts. Caveat: be careful with fixed-width formatted text where spaces are intentional.",
    "normalize_dates": "Mixed date formats prevent chronological sorting and time-series feature extraction. Standardising to ISO 8601 (YYYY-MM-DD) ensures consistent parsing across all libraries. Caveat: ambiguous dates like '01/02/2023' (is it Jan 2 or Feb 1?) may be interpreted incorrectly — verify a sample manually.",
    "manual_review": "This issue requires human judgment — automated fixes could introduce incorrect assumptions about your domain. Review the flagged rows and apply domain-specific business rules. Caveat: document your decision so others on your team understand why certain rows were modified.",
}

def explain_fix(fix_action: str, column: str, summary: dict = None) -> str:
    return EXPLANATIONS.get(fix_action, "This fix improves overall data consistency and reliability for downstream analysis and model training.")


# ─────────────────────────────────────────────
#  Chat with data (keyword-based)
# ─────────────────────────────────────────────

def chat_with_data(question: str, df: pd.DataFrame) -> str:
    q = question.lower()

    # Most nulls
    if any(w in q for w in ["null", "missing", "empty", "nan"]):
        null_counts = df.isna().sum().sort_values(ascending=False)
        top = null_counts[null_counts > 0]
        if top.empty:
            return "Great news — your dataset has no missing values! 🎉"
        lines = [f"  • {col}: {cnt} missing ({round(cnt/len(df)*100,1)}%)" for col, cnt in top.items()]
        return f"Columns with missing values:\n" + "\n".join(lines)

    # Duplicates
    if "duplicate" in q:
        dup = df.duplicated().sum()
        return f"The dataset has {dup} duplicate row(s) out of {len(df)} total rows."

    # Rows / columns / shape
    if any(w in q for w in ["row", "size", "shape", "how many", "count"]):
        return f"The dataset has {len(df)} rows and {len(df.columns)} columns.\nColumns: {', '.join(df.columns.tolist())}"

    if any(w in q for w in ["column", "feature", "field"]):
        dtypes = df.dtypes.apply(str)
        lines = [f"  • {col} ({dtype})" for col, dtype in dtypes.items()]
        return "Columns and their data types:\n" + "\n".join(lines)

    # Outliers
    if "outlier" in q:
        results = []
        for col in df.select_dtypes(include="number").columns:
            q1, q3 = df[col].quantile(0.25), df[col].quantile(0.75)
            iqr = q3 - q1
            if iqr > 0:
                count = int(((df[col] < q1 - 1.5*iqr) | (df[col] > q3 + 1.5*iqr)).sum())
                if count > 0:
                    results.append(f"  • {col}: {count} outlier(s)")
        return ("Columns with outliers (IQR method):\n" + "\n".join(results)) if results else "No outliers detected using the IQR method."

    # Summary / quality
    if any(w in q for w in ["summar", "quality", "overview", "report"]):
        total_nulls = int(df.isna().sum().sum())
        dups = int(df.duplicated().sum())
        num_cols = len(df.select_dtypes(include="number").columns)
        cat_cols = len(df.select_dtypes(include="object").columns)
        return (
            f"📊 Dataset Summary:\n"
            f"  • Rows: {len(df)}, Columns: {len(df.columns)}\n"
            f"  • Numeric columns: {num_cols}, Categorical columns: {cat_cols}\n"
            f"  • Total missing values: {total_nulls}\n"
            f"  • Duplicate rows: {dups}\n"
            f"  • Overall null rate: {round(total_nulls / (len(df) * len(df.columns)) * 100, 2)}%"
        )

    # Mean / average
    if any(w in q for w in ["mean", "average", "avg"]):
        stats = df.select_dtypes(include="number").mean().round(2)
        if stats.empty:
            return "No numeric columns found to compute averages."
        lines = [f"  • {col}: {val}" for col, val in stats.items()]
        return "Column averages:\n" + "\n".join(lines)

    # Max / min
    if "max" in q:
        stats = df.select_dtypes(include="number").max()
        lines = [f"  • {col}: {val}" for col, val in stats.items()]
        return "Maximum values:\n" + "\n".join(lines)

    if "min" in q:
        stats = df.select_dtypes(include="number").min()
        lines = [f"  • {col}: {val}" for col, val in stats.items()]
        return "Minimum values:\n" + "\n".join(lines)

    # Unique
    if "unique" in q:
        lines = [f"  • {col}: {df[col].nunique()} unique values" for col in df.columns]
        return "Unique value counts per column:\n" + "\n".join(lines)

    # dtype
    if "type" in q or "dtype" in q:
        lines = [f"  • {col}: {str(dtype)}" for col, dtype in df.dtypes.items()]
        return "Column data types:\n" + "\n".join(lines)

    # Fallback
    return (
        f"I can answer questions about your dataset ({len(df)} rows, {len(df.columns)} columns). "
        f"Try asking about: missing values, duplicates, outliers, column types, averages, min/max, unique values, or a summary."
    )


# ─────────────────────────────────────────────
#  Quality Score Computation
# ─────────────────────────────────────────────

def compute_quality_score(df: pd.DataFrame) -> dict:
    """
    Compute a comprehensive data quality score (0–100) broken into 4 dimensions:
      - Completeness   : penalises missing / null values
      - Uniqueness     : penalises duplicate rows
      - Consistency    : penalises mixed casing, whitespace, type issues
      - Validity       : penalises outliers, negative ages, constant columns
    Overall score = weighted average of all four.
    """
    total = len(df)
    num_cells = total * len(df.columns)
    if total == 0 or num_cells == 0:
        return {"overall": 0, "completeness": 0, "uniqueness": 0, "consistency": 0, "validity": 0, "breakdown": {}}

    breakdown = {}

    # ── Completeness (weight 30%) ──
    total_nulls = int(df.isna().sum().sum())
    null_pct = total_nulls / num_cells
    completeness = round(max(0, 100 - null_pct * 100 * 2), 1)   # 1% null → -2 pts
    breakdown["completeness"] = {"score": completeness, "detail": f"{total_nulls} missing value(s) across all columns", "weight": 30}

    # ── Uniqueness (weight 25%) ──
    dup_count = int(df.duplicated().sum())
    dup_pct = dup_count / total
    uniqueness = round(max(0, 100 - dup_pct * 100 * 5), 1)      # 1% dup → -5 pts
    breakdown["uniqueness"] = {"score": uniqueness, "detail": f"{dup_count} duplicate row(s)", "weight": 25}

    # ── Consistency (weight 25%) ──
    consistency_penalties = 0
    consistency_issues = []
    for col in df.select_dtypes(include="object").columns:
        non_null = df[col].dropna().astype(str).str.strip()
        if len(non_null) == 0:
            continue
        unique_vals = non_null.unique()
        # Mixed casing
        if len(set(v.lower() for v in unique_vals)) < len(unique_vals):
            penalties = len(unique_vals) - len(set(v.lower() for v in unique_vals))
            consistency_penalties += penalties * 2
            consistency_issues.append(f"'{col}' has mixed casing")
        # Whitespace
        padded = int((non_null != df[col].dropna().astype(str)).sum())
        if padded > 0:
            consistency_penalties += padded
            consistency_issues.append(f"'{col}' has whitespace padding")
    consistency = round(max(0, 100 - min(consistency_penalties, 50)), 1)
    breakdown["consistency"] = {
        "score": consistency,
        "detail": "; ".join(consistency_issues[:3]) if consistency_issues else "No formatting issues detected",
        "weight": 25
    }

    # ── Validity (weight 20%) ──
    validity_penalties = 0
    validity_issues = []
    for col in df.select_dtypes(include="number").columns:
        clean = df[col].dropna()
        if len(clean) > 4:
            q1, q3 = clean.quantile(0.25), clean.quantile(0.75)
            iqr = q3 - q1
            if iqr > 0:
                outlier_count = int(((clean < q1 - 1.5*iqr) | (clean > q3 + 1.5*iqr)).sum())
                if outlier_count > 0:
                    validity_penalties += outlier_count
                    validity_issues.append(f"'{col}' has {outlier_count} outlier(s)")
        # Constant columns
        if df[col].nunique() <= 1:
            validity_penalties += 10
            validity_issues.append(f"'{col}' is constant")
    validity = round(max(0, 100 - min(validity_penalties * 2, 50)), 1)
    breakdown["validity"] = {
        "score": validity,
        "detail": "; ".join(validity_issues[:3]) if validity_issues else "No validity issues detected",
        "weight": 20
    }

    # ── Overall (weighted) ──
    overall = round(
        (completeness * 0.30 + uniqueness * 0.25 + consistency * 0.25 + validity * 0.20),
        1
    )

    return {
        "overall": overall,
        "completeness": completeness,
        "uniqueness": uniqueness,
        "consistency": consistency,
        "validity": validity,
        "breakdown": breakdown,
        "grade": "A" if overall >= 90 else "B" if overall >= 75 else "C" if overall >= 60 else "D" if overall >= 45 else "F",
    }


# ─────────────────────────────────────────────
#  Bias Detection
# ─────────────────────────────────────────────

# Words that may signal demographic bias in text data
GENDER_KEYWORDS = {
    "male_biased": ["he ", "him ", "his ", "man", "men", "male", "boy", "husband", "father", "son", "brother", "king", "lord", "mr."],
    "female_biased": ["she ", "her ", "hers ", "woman", "women", "female", "girl", "wife", "mother", "daughter", "sister", "queen", "lady", "mrs.", "ms."],
}
SENSITIVE_COLS = ["gender", "sex", "race", "ethnicity", "religion", "nationality", "age", "disability", "marital_status", "income", "salary", "wage"]
NEGATIVE_WORDS = ["worse", "inferior", "lazy", "violent", "criminal", "dangerous", "uneducated", "stupid", "backward", "primitive"]
COMPARISON_WORDS = ["better than", "worse than", "smarter than", "more capable", "less capable", "more likely to", "less likely to"]


def detect_bias(df: pd.DataFrame) -> dict:
    """
    Detect potential bias in the dataset across 4 categories:
    1. Gender representation bias (statistical imbalance)
    2. Demographic keyword bias (text columns)
    3. Sensitive attribute presence (protected columns)
    4. Outcome disparity (salary/score gaps by group)
    """
    findings = []
    risk_level = "low"

    # ── 1. Sensitive column presence ──
    found_sensitive = [col for col in df.columns if col.lower() in SENSITIVE_COLS]
    if found_sensitive:
        findings.append({
            "category": "Sensitive Attributes",
            "severity": "medium",
            "finding": f"Dataset contains potentially sensitive columns: {', '.join(found_sensitive)}.",
            "explanation": "Including protected attributes (gender, race, age, etc.) directly as model features can lead to discriminatory predictions. Use these columns only for bias auditing, not as input features.",
            "recommendation": "Consider removing or anonymizing these columns before model training.",
            "affected_columns": found_sensitive,
        })
        risk_level = "medium"

    # ── 2. Gender representation imbalance ──
    for col in df.columns:
        if col.lower() in ("gender", "sex"):
            counts = df[col].value_counts(normalize=True)
            if len(counts) >= 2:
                top_pct = round(counts.iloc[0] * 100, 1)
                if top_pct > 70:
                    findings.append({
                        "category": "Gender Representation",
                        "severity": "high",
                        "finding": f"Column '{col}' is heavily skewed: '{counts.index[0]}' = {top_pct}% of rows.",
                        "explanation": "Models trained on gender-imbalanced data may perform significantly worse for underrepresented groups and amplify real-world gender disparities.",
                        "recommendation": "Upsample the minority group, use stratified sampling, or apply class-weighted training.",
                        "affected_columns": [col],
                    })
                    risk_level = "high"

    # ── 3. Text columns: keyword bias scan ──
    text_cols = df.select_dtypes(include="object").columns
    for col in text_cols:
        if col.lower() in SENSITIVE_COLS:
            continue
        all_text = " ".join(df[col].dropna().astype(str).str.lower().tolist())
        if len(all_text) < 20:
            continue

        male_hits = sum(all_text.count(w) for w in GENDER_KEYWORDS["male_biased"])
        female_hits = sum(all_text.count(w) for w in GENDER_KEYWORDS["female_biased"])
        total_hits = male_hits + female_hits

        if total_hits > 5:
            ratio = male_hits / total_hits if total_hits > 0 else 0.5
            if ratio > 0.75 or ratio < 0.25:
                dominant = "male-gendered" if ratio > 0.75 else "female-gendered"
                findings.append({
                    "category": "Gender Language Bias",
                    "severity": "medium",
                    "finding": f"Column '{col}' text is predominantly {dominant} (M:{male_hits} / F:{female_hits} gendered words).",
                    "explanation": "Text training data with skewed gender language teaches models to associate certain roles, traits, or professions with one gender.",
                    "recommendation": "Audit and rebalance text samples, or apply gender-neutral language normalization.",
                    "affected_columns": [col],
                })
                if risk_level == "low":
                    risk_level = "medium"

        # Negative/comparison words
        neg_hits = [w for w in NEGATIVE_WORDS if w in all_text]
        comp_hits = [w for w in COMPARISON_WORDS if w in all_text]
        if neg_hits:
            findings.append({
                "category": "Negative Stereotype Language",
                "severity": "high",
                "finding": f"Column '{col}' contains potentially biased negative terms: {', '.join(neg_hits[:5])}.",
                "explanation": "Negative stereotypes in training text cause models to associate these terms with specific groups, producing harmful predictions.",
                "recommendation": "Remove or rephrase sentences containing these terms before using the data for training.",
                "affected_columns": [col],
            })
            risk_level = "high"
        if comp_hits:
            findings.append({
                "category": "Comparative Bias",
                "severity": "medium",
                "finding": f"Column '{col}' contains comparative phrases that may encode bias: {', '.join(comp_hits[:3])}.",
                "explanation": "Comparative statements like 'better than' or 'more likely to' often encode stereotypical group differences.",
                "recommendation": "Review these sentences manually and remove or reframe comparisons.",
                "affected_columns": [col],
            })

    # ── 4. Outcome disparity (salary/score by categorical group) ──
    numeric_cols = df.select_dtypes(include="number").columns.tolist()
    outcome_keywords = ["salary", "wage", "income", "score", "rating", "grade", "pay"]
    outcome_cols = [c for c in numeric_cols if any(k in c.lower() for k in outcome_keywords)]
    group_cols = [c for c in df.columns if c.lower() in ("gender", "sex", "department", "race", "ethnicity", "group")]

    for out_col in outcome_cols:
        for grp_col in group_cols:
            try:
                grouped = df.groupby(grp_col)[out_col].mean().dropna()
                if len(grouped) >= 2:
                    gap = round((grouped.max() - grouped.min()) / grouped.mean() * 100, 1)
                    if gap > 20:
                        findings.append({
                            "category": "Outcome Disparity",
                            "severity": "high",
                            "finding": f"'{out_col}' differs by {gap}% across groups in '{grp_col}'. Stats: {grouped.round(1).to_dict()}",
                            "explanation": f"A {gap}% disparity in '{out_col}' across '{grp_col}' groups may reflect historical discrimination. Models trained on this data will replicate and potentially amplify the disparity.",
                            "recommendation": "Investigate whether the disparity has a legitimate business explanation. If not, consider fairness-aware preprocessing or re-weighting.",
                            "affected_columns": [out_col, grp_col],
                        })
                        risk_level = "high"
            except Exception:
                pass

    # ── Overall risk level summary ──
    risk_descriptions = {
        "low": "No significant bias signals detected. The dataset appears relatively balanced.",
        "medium": "Some potential bias indicators found. Review flagged columns before using for sensitive ML tasks.",
        "high": "High bias risk detected. The dataset contains patterns that may lead to discriminatory model outputs. Immediate review recommended.",
    }

    return {
        "overall_risk": risk_level,
        "risk_description": risk_descriptions[risk_level],
        "total_findings": len(findings),
        "findings": findings,
        "categories_checked": ["Sensitive Attributes", "Gender Representation", "Gender Language", "Negative Stereotypes", "Comparative Language", "Outcome Disparity"],
    }
