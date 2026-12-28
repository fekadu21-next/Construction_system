#!/usr/bin/env python3
"""
Train and evaluate a Scikit-Learn Random Forest Regressor for BuildManage
construction project delay prediction (target: delay_days).

Usage:
    python Backend/services/train_delay_model.py
"""

import json
import os
from datetime import datetime, timezone

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupKFold, GroupShuffleSplit
from sklearn.pipeline import Pipeline

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_CSV_PATH = os.path.join(BASE_DIR, "dely.csv")
PROCESSED_CSV_PATH = os.path.join(BASE_DIR, "ethiopian_construction_delay_dataset.csv")
MODEL_PATH = os.path.join(BASE_DIR, "random_forest_delay_model.pkl")
ARTIFACTS_DIR = os.path.join(BASE_DIR, "ai_artifacts")

FEATURE_NAMES = [
    "snapshot_stage",
    "planned_duration_days",
    "elapsed_ratio",
    "avg_task_progress",
    "spi",
    "overdue_task_ratio",
    "blocked_task_ratio",
    "behind_schedule_milestone_ratio",
    "attendance_rate",
    "total_downtime_hours",
    "open_incidents_count",
    "critical_high_incidents_count",
    "avg_material_delay_days",
    "pending_material_requests_count",
    "budget_utilization_ratio",
    "failed_inspection_ratio",
]


def derive_realistic_delay_days(df: pd.DataFrame, seed: int = 42) -> np.ndarray:
    """
    Derive realistic non-negative delay_days from Ethiopian construction project
    schedule, resource, material, and risk features (without using is_delayed).
    """
    rng = np.random.default_rng(seed)

    # Schedule slippage component from SPI (< 1.0 indicates behind schedule)
    spi_gap = np.clip(1.0 - df["spi"].to_numpy(dtype=float), 0.0, 0.75)
    schedule_slip = df["planned_duration_days"].to_numpy(dtype=float) * (spi_gap * 0.45)

    # Overrun beyond planned elapsed ratio
    overrun_ratio = np.clip(df["elapsed_ratio"].to_numpy(dtype=float) - 1.0, 0.0, 0.5)
    elapsed_overrun = df["planned_duration_days"].to_numpy(dtype=float) * overrun_ratio * 0.35

    # Task & milestone bottlenecks
    task_milestone_impact = (
        df["overdue_task_ratio"].to_numpy(dtype=float) * 28.0
        + df["blocked_task_ratio"].to_numpy(dtype=float) * 22.0
        + df["behind_schedule_milestone_ratio"].to_numpy(dtype=float) * 20.0
    )

    # Material supply chain & procurement delays (common in Ethiopian projects)
    material_impact = (
        df["avg_material_delay_days"].to_numpy(dtype=float) * 0.85
        + df["pending_material_requests_count"].to_numpy(dtype=float) * 0.65
    )

    # Workforce attendance & equipment/site downtime
    attendance_gap = np.clip(0.88 - df["attendance_rate"].to_numpy(dtype=float), 0.0, 0.45)
    workforce_downtime_impact = (
        attendance_gap * 24.0
        + (df["total_downtime_hours"].to_numpy(dtype=float) / 10.0) * 0.9
    )

    # Site incidents & failed quality inspections (rework)
    risk_quality_impact = (
        df["open_incidents_count"].to_numpy(dtype=float) * 0.7
        + df["critical_high_incidents_count"].to_numpy(dtype=float) * 1.9
        + df["failed_inspection_ratio"].to_numpy(dtype=float) * 18.0
    )

    # Healthy-project buffer (projects with SPI >= 0.95 and low blockers stay near 0)
    raw_delay = (
        schedule_slip
        + elapsed_overrun
        + task_milestone_impact
        + material_impact
        + workforce_downtime_impact
        + risk_quality_impact
        - 4.5
    )

    # Add realistic project variance
    noise = rng.normal(loc=0.0, scale=1.8, size=len(df))
    delay_days = np.clip(raw_delay + noise, 0.0, None)
    return np.round(delay_days, 2)


def main():
    os.makedirs(ARTIFACTS_DIR, exist_ok=True)

    print(f"Loading dataset from {RAW_CSV_PATH}...")
    df = pd.read_csv(RAW_CSV_PATH)
    initial_rows = len(df)

    # Check duplicates & missing values
    dup_count = int(df.duplicated().sum())
    if dup_count > 0:
        df = df.drop_duplicates().reset_index(drop=True)
    missing_counts = df[FEATURE_NAMES].isna().sum().to_dict()

    # Add delay_days target if missing
    if "delay_days" not in df.columns:
        df["delay_days"] = derive_realistic_delay_days(df)
        df.to_csv(PROCESSED_CSV_PATH, index=False)
        print(f"Added realistic delay_days target -> saved to {PROCESSED_CSV_PATH}")

    # Exclude project_id and is_delayed from model features
    X = df[FEATURE_NAMES].copy()
    y = np.clip(df["delay_days"].to_numpy(dtype=float), 0.0, None)
    groups = df["project_id"].astype(str).to_numpy()

    # Group-based train/test split (80% train / 20% test, zero project_id leakage)
    gss = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_idx, test_idx = next(gss.split(X, y, groups=groups))

    X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
    y_train, y_test = y[train_idx], y[test_idx]
    groups_train = groups[train_idx]
    groups_test = groups[test_idx]

    overlap = len(set(groups_train).intersection(set(groups_test)))
    assert overlap == 0, f"Data leakage detected: {overlap} overlapping projects!"
    print(f"Group split complete: train={len(X_train)}, test={len(X_test)}, project overlap={overlap}")

    # Hyperparameter tuning on training set ONLY using 3-fold GroupKFold
    # (Subsample 25,000 training rows for fast CV selection, then refit on full X_train)
    rng = np.random.default_rng(42)
    cv_size = min(25000, len(X_train))
    cv_pos = rng.choice(len(X_train), size=cv_size, replace=False)
    X_cv = X_train.iloc[cv_pos]
    y_cv = y_train[cv_pos]
    g_cv = groups_train[cv_pos]

    param_candidates = [
        {"n_estimators": 200, "max_depth": 20, "min_samples_split": 5, "min_samples_leaf": 2},
        {"n_estimators": 200, "max_depth": 16, "min_samples_split": 5, "min_samples_leaf": 2},
        {"n_estimators": 250, "max_depth": 24, "min_samples_split": 4, "min_samples_leaf": 2},
    ]

    gkf = GroupKFold(n_splits=3)
    best_params = param_candidates[0]
    best_cv_rmse = float("inf")
    cv_results = []

    print("Running 3-fold GroupKFold tuning on training data...")
    for params in param_candidates:
        fold_rmses = []
        for tr_i, val_i in gkf.split(X_cv, y_cv, groups=g_cv):
            pipe = Pipeline([
                ("imputer", SimpleImputer(strategy="median")),
                ("regressor", RandomForestRegressor(**params, random_state=42, n_jobs=-1)),
            ])
            pipe.fit(X_cv.iloc[tr_i], y_cv[tr_i])
            preds = pipe.predict(X_cv.iloc[val_i])
            fold_rmses.append(float(np.sqrt(mean_squared_error(y_cv[val_i], preds))))
        mean_rmse = float(np.mean(fold_rmses))
        cv_results.append({"params": params, "cv_rmse": round(mean_rmse, 4)})
        print(f"  Params {params} -> CV RMSE: {mean_rmse:.4f}")
        if mean_rmse < best_cv_rmse:
            best_cv_rmse = mean_rmse
            best_params = params

    print(f"Selected best params: {best_params} (CV RMSE: {best_cv_rmse:.4f})")

    # Fit final pipeline on full training set
    final_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("regressor", RandomForestRegressor(**best_params, random_state=42, n_jobs=-1)),
    ])
    final_pipeline.fit(X_train, y_train)

    # Evaluate ONLY on held-out test set
    y_pred = np.clip(final_pipeline.predict(X_test), 0.0, None)
    mae = float(mean_absolute_error(y_test, y_pred))
    mse = float(mean_squared_error(y_test, y_pred))
    rmse = float(np.sqrt(mse))
    r2 = float(r2_score(y_test, y_pred))

    metrics = {
        "mae": round(mae, 4),
        "mse": round(mse, 4),
        "rmse": round(rmse, 4),
        "r2": round(r2, 4),
    }
    print(f"Held-out Test Metrics -> MAE: {mae:.4f}, MSE: {mse:.4f}, RMSE: {rmse:.4f}, R2: {r2:.4f}")

    # Feature importances
    rf_model = final_pipeline.named_steps["regressor"]
    importances = {
        name: round(float(imp), 6)
        for name, imp in sorted(zip(FEATURE_NAMES, rf_model.feature_importances_), key=lambda x: x[1], reverse=True)
    }

    # Save model bundle with preprocessing pipeline and feature names
    model_bundle = {
        "pipeline": final_pipeline,
        "feature_names": FEATURE_NAMES,
        "target_name": "delay_days",
        "model_type": "RandomForestRegressor",
        "model_config": {**best_params, "random_state": 42, "n_jobs": -1},
        "metrics": metrics,
        "feature_importances": importances,
        "dataset_summary": {
            "total_records": int(len(df)),
            "initial_records": int(initial_rows),
            "duplicates_removed": dup_count,
            "train_records": int(len(X_train)),
            "test_records": int(len(X_test)),
            "unique_projects_train": int(len(set(groups_train))),
            "unique_projects_test": int(len(set(groups_test))),
            "missing_values_before_imputation": missing_counts,
        },
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }
    joblib.dump(model_bundle, MODEL_PATH, compress=3)
    print(f"Saved model bundle to {MODEL_PATH}")

    # Save evaluation report JSON & Markdown
    eval_report = {
        "model_type": "RandomForestRegressor",
        "model_config": model_bundle["model_config"],
        "cv_tuning_results": cv_results,
        "test_metrics": metrics,
        "feature_importances": importances,
        "dataset_summary": model_bundle["dataset_summary"],
        "trained_at": model_bundle["trained_at"],
    }
    with open(os.path.join(ARTIFACTS_DIR, "delay_model_evaluation.json"), "w", encoding="utf-8") as f:
        json.dump(eval_report, f, indent=2)

    with open(os.path.join(ARTIFACTS_DIR, "delay_model_evaluation.md"), "w", encoding="utf-8") as f:
        f.write("# Random Forest Delay Prediction — Evaluation Report\n\n")
        f.write(f"- **Trained At:** {model_bundle['trained_at']}\n")
        f.write(f"- **Dataset:** {len(df):,} rows (Train: {len(X_train):,}, Held-out Test: {len(X_test):,}, 0 project overlap)\n")
        f.write(f"- **Model Config:** `{model_bundle['model_config']}`\n\n")
        f.write("## Held-Out Test Metrics\n")
        f.write(f"- **MAE:** {metrics['mae']} days\n")
        f.write(f"- **MSE:** {metrics['mse']}\n")
        f.write(f"- **RMSE:** {metrics['rmse']} days\n")
        f.write(f"- **R² Score:** {metrics['r2']}\n\n")
        f.write("## Top Feature Importances\n")
        for k, v in list(importances.items())[:10]:
            f.write(f"- `{k}`: {v:.4f}\n")

    # 1. Actual vs Predicted graph
    sample_n = min(3000, len(y_test))
    idx_plot = rng.choice(len(y_test), size=sample_n, replace=False)
    plt.figure(figsize=(7, 6))
    plt.scatter(y_test[idx_plot], y_pred[idx_plot], alpha=0.35, s=12, color="#2563eb")
    max_val = max(float(np.max(y_test[idx_plot])), float(np.max(y_pred[idx_plot])))
    plt.plot([0, max_val], [0, max_val], "r--", linewidth=1.5, label="Ideal (y = x)")
    plt.xlabel("Actual Delay Days")
    plt.ylabel("Predicted Delay Days")
    plt.title(f"Actual vs Predicted Delay Days (Test R² = {r2:.4f}, RMSE = {rmse:.2f}d)")
    plt.legend()
    plt.tight_layout()
    plt.savefig(os.path.join(ARTIFACTS_DIR, "actual_vs_predicted_delay.png"), dpi=150)
    plt.close()

    # 2. Feature Importance graph
    sorted_feats = list(importances.keys())[::-1]
    sorted_vals = [importances[k] for k in sorted_feats]
    plt.figure(figsize=(8, 6))
    plt.barh(sorted_feats, sorted_vals, color="#4f46e5")
    plt.xlabel("Feature Importance")
    plt.title("Random Forest Feature Importance (Delay Days)")
    plt.tight_layout()
    plt.savefig(os.path.join(ARTIFACTS_DIR, "feature_importance.png"), dpi=150)
    plt.close()

    # 3. Residual Error graph
    residuals = y_test - y_pred
    plt.figure(figsize=(7, 5))
    plt.hist(residuals, bins=50, color="#0ea5e9", edgecolor="white", alpha=0.85)
    plt.axvline(0, color="red", linestyle="--", linewidth=1.2)
    plt.xlabel("Residual Error (Actual - Predicted Days)")
    plt.ylabel("Frequency")
    plt.title(f"Residual Error Distribution (MAE = {mae:.2f}d)")
    plt.tight_layout()
    plt.savefig(os.path.join(ARTIFACTS_DIR, "residual_errors.png"), dpi=150)
    plt.close()

    print(f"Saved evaluation report and 3 graphs in {ARTIFACTS_DIR}")


if __name__ == "__main__":
    main()
