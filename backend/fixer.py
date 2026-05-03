"""
fixer.py
Pure-Pandas fix functions. Each function accepts a DataFrame and optional
parameters, applies the fix, and returns (new_df, summary_dict).
"""
import pandas as pd
import numpy as np


def fill_missing(df: pd.DataFrame, column: str, strategy: str = "auto") -> tuple:
    """Fill missing values in a column using the given strategy."""
    df = df.copy()
    col = df[column]
    before_null = int(col.isna().sum())

    if strategy == "auto":
        strategy = "mean" if pd.api.types.is_numeric_dtype(col) else "mode"

    if strategy == "mean":
        fill_val = col.mean()
    elif strategy == "median":
        fill_val = col.median()
    elif strategy == "mode":
        fill_val = col.mode().iloc[0] if not col.mode().empty else "Unknown"
    elif strategy == "ffill":
        df[column] = col.ffill()
        return df, {"rows_affected": before_null, "strategy": "forward-fill", "column": column}
    elif strategy == "drop":
        df = df.dropna(subset=[column])
        return df, {"rows_affected": before_null, "strategy": "dropped rows", "column": column}
    else:
        fill_val = strategy  # treat as literal value

    df[column] = col.fillna(fill_val)
    return df, {"rows_affected": before_null, "fill_value": str(fill_val), "strategy": strategy, "column": column}


def remove_duplicates(df: pd.DataFrame) -> tuple:
    """Remove fully duplicate rows."""
    df = df.copy()
    before = len(df)
    df = df.drop_duplicates()
    removed = before - len(df)
    return df, {"rows_removed": removed}


def cap_outliers_iqr(df: pd.DataFrame, column: str) -> tuple:
    """Cap outliers using the IQR method (Winsorize at 1.5 * IQR)."""
    df = df.copy()
    col = df[column].dropna()
    q1, q3 = col.quantile(0.25), col.quantile(0.75)
    iqr = q3 - q1
    lower, upper = q1 - 1.5 * iqr, q3 + 1.5 * iqr
    before = ((df[column] < lower) | (df[column] > upper)).sum()
    df[column] = df[column].clip(lower=lower, upper=upper)
    return df, {"rows_affected": int(before), "lower_bound": round(lower, 4), "upper_bound": round(upper, 4), "column": column}


def normalize_casing(df: pd.DataFrame, column: str, case: str = "lower") -> tuple:
    """Normalize string casing in a column."""
    df = df.copy()
    col = df[column].astype(str)
    if case == "lower":
        df[column] = col.str.lower().str.strip()
    elif case == "upper":
        df[column] = col.str.upper().str.strip()
    elif case == "title":
        df[column] = col.str.title().str.strip()
    else:
        df[column] = col.str.strip()
    return df, {"column": column, "case": case, "rows_affected": len(df)}


def convert_dtype(df: pd.DataFrame, column: str, target_type: str) -> tuple:
    """Attempt to convert a column to the target dtype."""
    df = df.copy()
    before_nulls = int(df[column].isna().sum())
    errors = 0
    if target_type in ("numeric", "float", "int"):
        df[column] = pd.to_numeric(df[column], errors="coerce")
        errors = int(df[column].isna().sum()) - before_nulls
    elif target_type in ("datetime", "date"):
        df[column] = pd.to_datetime(df[column], errors="coerce")
        errors = int(df[column].isna().sum()) - before_nulls
    elif target_type == "string":
        df[column] = df[column].astype(str)
    return df, {"column": column, "target_type": target_type, "conversion_errors": max(0, errors)}


def drop_constant_columns(df: pd.DataFrame, threshold: float = 0.99) -> tuple:
    """Drop columns where a single value accounts for >= threshold of rows."""
    df = df.copy()
    dropped = []
    for col in df.columns:
        top_freq = df[col].value_counts(normalize=True).iloc[0] if not df[col].dropna().empty else 0
        if top_freq >= threshold:
            dropped.append(col)
    df = df.drop(columns=dropped)
    return df, {"dropped_columns": dropped}


def strip_whitespace(df: pd.DataFrame, column: str) -> tuple:
    """Strip leading/trailing whitespace from string column."""
    df = df.copy()
    df[column] = df[column].astype(str).str.strip()
    return df, {"column": column, "rows_affected": len(df)}


def normalize_dates(df: pd.DataFrame, column: str, fmt: str = "%Y-%m-%d") -> tuple:
    """Parse and reformat a date column to a standard format."""
    df = df.copy()
    parsed = pd.to_datetime(df[column], errors="coerce")
    converted = parsed.notna().sum()
    df[column] = parsed.dt.strftime(fmt).where(parsed.notna(), df[column])
    return df, {"column": column, "rows_converted": int(converted), "target_format": fmt}
