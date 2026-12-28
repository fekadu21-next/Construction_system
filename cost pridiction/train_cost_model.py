"""
BuildManage Ethiopian Construction Cost Prediction — Training Pipeline
Algorithm: HistGradientBoostingRegressor (LightGBM-style Histogram Gradient Boosting)
Split: Leak-free GroupShuffleSplit on project_id (70% Train / 15% Val / 15% Test)
Target: Overrun ratio (actual_final_cost_etb / approved_budget_etb), converted to ETB
"""

import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_absolute_percentage_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OrdinalEncoder

# ============================================================
# 1. PATHS & CONFIGURATION
# ============================================================

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent

CANDIDATE_DATASETS = [
    ROOT_DIR / "buildmanage_output" / "buildmanage_ethiopia_synthetic_80000.csv",
    BASE_DIR / "buildmanage_output" / "buildmanage_ethiopia_synthetic_80000.csv",
]

ARTIFACTS_DIR = BASE_DIR / "artifacts"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

MODEL_FILE = ARTIFACTS_DIR / "cost_prediction_model.joblib"
METRICS_JSON = ARTIFACTS_DIR / "evaluation_report.json"
METRICS_TXT = ARTIFACTS_DIR / "evaluation_report.txt"

SEED = 42

CATEGORICAL_COLS = ["project_type", "region", "city"]

NUMERIC_BASE_COLS = [
    "snapshot_month",
    "approved_budget_etb",
    "planned_duration_days",
    "elapsed_days",
    "progress_pct",
    "material_cost_to_date_etb",
    "labor_cost_to_date_etb",
    "equipment_cost_to_date_etb",
    "other_cost_to_date_etb",
    "actual_cost_to_date_etb",
    "schedule_variance_days",
]

ENGINEERED_COLS = [
    "spend_ratio",
    "progress_ratio",
    "earned_value_etb",
    "cpi_proxy",
    "eac_to_budget_ratio",
    "time_ratio",
    "delay_ratio",
    "material_share_to_date",
    "labor_share_to_date",
    "equipment_share_to_date",
    "other_share_to_date",
]

FEATURE_COLS = CATEGORICAL_COLS + NUMERIC_BASE_COLS + ENGINEERED_COLS


# ============================================================
# 2. FEATURE ENGINEERING (SHARED WITH INFERENCE)
# ============================================================

def build_features(df: pd.DataFrame) -> pd.DataFrame:
    """Create leak-free Earned Value Management (EVM) & schedule features."""
    out = df.copy()

    budget = np.maximum(out["approved_budget_etb"].astype(float), 1.0)
    duration = np.maximum(out["planned_duration_days"].astype(float), 1.0)
    progress_ratio = np.clip(out["progress_pct"].astype(float) / 100.0, 0.005, 1.0)
    actual_cost = np.maximum(out["actual_cost_to_date_etb"].astype(float), 1.0)

    earned_value = budget * progress_ratio
    eac_evm = actual_cost / progress_ratio

    out["spend_ratio"] = actual_cost / budget
    out["progress_ratio"] = progress_ratio
    out["earned_value_etb"] = earned_value
    out["cpi_proxy"] = np.clip(earned_value / actual_cost, 0.20, 3.0)
    out["eac_to_budget_ratio"] = np.clip(eac_evm / budget, 0.30, 3.5)
    out["time_ratio"] = out["elapsed_days"].astype(float) / duration
    out["delay_ratio"] = out["schedule_variance_days"].astype(float) / duration

    out["material_share_to_date"] = out["material_cost_to_date_etb"].astype(float) / actual_cost
    out["labor_share_to_date"] = out["labor_cost_to_date_etb"].astype(float) / actual_cost
    out["equipment_share_to_date"] = out["equipment_cost_to_date_etb"].astype(float) / actual_cost
    out["other_share_to_date"] = out["other_cost_to_date_etb"].astype(float) / actual_cost

    return out[FEATURE_COLS]


def resolve_dataset_path() -> Path:
    for path in CANDIDATE_DATASETS:
        if path.exists():
            return path
    raise FileNotFoundError(
        "Could not find buildmanage_ethiopia_synthetic_80000.csv in "
        + ", ".join(str(p) for p in CANDIDATE_DATASETS)
    )


# ============================================================
# 3. LEAK-FREE GROUP SPLIT (70% TRAIN / 15% VAL / 15% TEST)
# ============================================================

def group_split_dataset(df: pd.DataFrame):
    gss1 = GroupShuffleSplit(n_splits=1, test_size=0.30, random_state=SEED)
    train_idx, temp_idx = next(gss1.split(df, groups=df["project_id"]))

    train_df = df.iloc[train_idx].reset_index(drop=True)
    temp_df = df.iloc[temp_idx].reset_index(drop=True)

    gss2 = GroupShuffleSplit(n_splits=1, test_size=0.50, random_state=SEED)
    val_idx, test_idx = next(gss2.split(temp_df, groups=temp_df["project_id"]))

    val_df = temp_df.iloc[val_idx].reset_index(drop=True)
    test_df = temp_df.iloc[test_idx].reset_index(drop=True)

    # Verify zero project_id overlap across splits
    train_ids = set(train_df["project_id"])
    val_ids = set(val_df["project_id"])
    test_ids = set(test_df["project_id"])
    assert train_ids.isdisjoint(val_ids), "Project leakage between train and val!"
    assert train_ids.isdisjoint(test_ids), "Project leakage between train and test!"
    assert val_ids.isdisjoint(test_ids), "Project leakage between val and test!"

    return train_df, val_df, test_df


# ============================================================
# 4. MODEL PIPELINE & TRAINING
# ============================================================

def build_pipeline() -> Pipeline:
    preprocessor = ColumnTransformer(
        transformers=[
            (
                "cat",
                OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1),
                CATEGORICAL_COLS,
            ),
            ("num", "passthrough", NUMERIC_BASE_COLS + ENGINEERED_COLS),
        ]
    )

    regressor = HistGradientBoostingRegressor(
        loss="squared_error",
        learning_rate=0.05,
        max_iter=500,
        max_leaf_nodes=63,
        min_samples_leaf=30,
        l2_regularization=1.0,
        early_stopping=True,
        validation_fraction=0.15,
        n_iter_no_change=25,
        categorical_features=[0, 1, 2],
        random_state=SEED,
    )

    return Pipeline([
        ("preprocessor", preprocessor),
        ("regressor", regressor),
    ])


def compute_metrics(y_true_etb: np.ndarray, y_pred_etb: np.ndarray) -> dict:
    return {
        "mae_etb": round(float(mean_absolute_error(y_true_etb, y_pred_etb)), 2),
        "rmse_etb": round(float(np.sqrt(mean_squared_error(y_true_etb, y_pred_etb))), 2),
        "mape_pct": round(float(mean_absolute_percentage_error(y_true_etb, y_pred_etb) * 100.0), 3),
        "r2": round(float(r2_score(y_true_etb, y_pred_etb)), 5),
    }


def main():
    dataset_path = resolve_dataset_path()
    print(f"Loading dataset: {dataset_path}")
    df = pd.read_csv(dataset_path)

    train_df, val_df, test_df = group_split_dataset(df)
    print(
        f"Group Split (zero project leakage):\n"
        f"  Train: {len(train_df):,} rows ({train_df['project_id'].nunique():,} projects)\n"
        f"  Val:   {len(val_df):,} rows ({val_df['project_id'].nunique():,} projects)\n"
        f"  Test:  {len(test_df):,} rows ({test_df['project_id'].nunique():,} projects)"
    )

    X_train = build_features(train_df)
    y_train_ratio = train_df["actual_final_cost_etb"].values / train_df["approved_budget_etb"].values

    X_val = build_features(val_df)
    X_test = build_features(test_df)

    print("\nTraining HistGradientBoostingRegressor (overrun-ratio formulation)...")
    model = build_pipeline()
    model.fit(X_train, y_train_ratio)

    # Evaluate in ETB on validation and unseen test sets
    val_pred_etb = np.clip(model.predict(X_val), 0.70, 2.50) * val_df["approved_budget_etb"].values
    test_pred_etb = np.clip(model.predict(X_test), 0.70, 2.50) * test_df["approved_budget_etb"].values

    val_metrics = compute_metrics(val_df["actual_final_cost_etb"].values, val_pred_etb)
    test_metrics = compute_metrics(test_df["actual_final_cost_etb"].values, test_pred_etb)

    # Per-stage breakdown on unseen test set
    test_eval = test_df.copy()
    test_eval["pred_etb"] = test_pred_etb
    by_stage = {}
    for stage, grp in test_eval.groupby("snapshot_month"):
        by_stage[f"stage_{int(stage)}"] = compute_metrics(grp["actual_final_cost_etb"].values, grp["pred_etb"].values)

    # Per-project-type breakdown on unseen test set
    by_type = {}
    for ptype, grp in test_eval.groupby("project_type"):
        by_type[ptype] = compute_metrics(grp["actual_final_cost_etb"].values, grp["pred_etb"].values)

    # Save trained artifact bundle
    artifact = {
        "model": model,
        "feature_cols": FEATURE_COLS,
        "categorical_cols": CATEGORICAL_COLS,
        "numeric_base_cols": NUMERIC_BASE_COLS,
        "engineered_cols": ENGINEERED_COLS,
        "algorithm": "HistGradientBoostingRegressor",
        "target_type": "overrun_ratio_to_etb",
        "dataset_path": str(dataset_path),
        "test_metrics": test_metrics,
    }
    joblib.dump(artifact, MODEL_FILE)

    report = {
        "algorithm": "HistGradientBoostingRegressor (scikit-learn)",
        "split": {
            "method": "GroupShuffleSplit on project_id",
            "train_rows": len(train_df),
            "train_projects": int(train_df["project_id"].nunique()),
            "val_rows": len(val_df),
            "val_projects": int(val_df["project_id"].nunique()),
            "test_rows": len(test_df),
            "test_projects": int(test_df["project_id"].nunique()),
        },
        "validation_metrics": val_metrics,
        "test_metrics": test_metrics,
        "test_metrics_by_stage": by_stage,
        "test_metrics_by_project_type": by_type,
    }
    METRICS_JSON.write_text(json.dumps(report, indent=4), encoding="utf-8")

    lines = [
        "BUILDMANAGE COST PREDICTION — EVALUATION REPORT",
        "=" * 60,
        f"Algorithm: {report['algorithm']}",
        f"Validation: MAE={val_metrics['mae_etb']:,.2f} ETB | MAPE={val_metrics['mape_pct']:.2f}% | R2={val_metrics['r2']:.4f}",
        f"Test (Unseen): MAE={test_metrics['mae_etb']:,.2f} ETB | RMSE={test_metrics['rmse_etb']:,.2f} ETB | MAPE={test_metrics['mape_pct']:.2f}% | R2={test_metrics['r2']:.4f}",
        "",
        "TEST PERFORMANCE BY LIFECYCLE STAGE (1 -> 8)",
        "-" * 60,
    ]
    for stage_key, m in by_stage.items():
        lines.append(f"{stage_key:8s} | MAE={m['mae_etb']:>12,.2f} ETB | MAPE={m['mape_pct']:>6.2f}% | R2={m['r2']:.4f}")
    lines.extend(["", "TEST PERFORMANCE BY PROJECT TYPE", "-" * 60])
    for pt, m in by_type.items():
        lines.append(f"{pt:32s} | MAPE={m['mape_pct']:>6.2f}% | R2={m['r2']:.4f}")

    METRICS_TXT.write_text("\n".join(lines), encoding="utf-8")
    print("\n" + "\n".join(lines))
    print(f"\nModel saved to: {MODEL_FILE}")
    print(f"Report saved to: {METRICS_TXT}")


if __name__ == "__main__":
    main()
