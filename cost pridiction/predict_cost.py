"""
BuildManage Ethiopian Construction Cost Prediction — Inference Script
Loads cost_prediction_model.joblib and predicts final cost (ETB) for any live project snapshot.
"""

import json
import sys
from pathlib import Path
import joblib
import numpy as np
import pandas as pd

from train_cost_model import build_features

MODEL_FILE = Path(__file__).resolve().parent / "artifacts" / "cost_prediction_model.joblib"


def predict_project_cost(payload: dict) -> dict:
    if not MODEL_FILE.exists():
        raise FileNotFoundError(
            f"Trained model not found at {MODEL_FILE}. Run 'python train_cost_model.py' first."
        )

    artifact = joblib.load(MODEL_FILE)
    model = artifact["model"]

    row = {
        "project_type": payload["project_type"],
        "region": payload["region"],
        "city": payload["city"],
        "snapshot_month": int(payload.get("snapshot_month", 4)),
        "approved_budget_etb": float(payload["approved_budget_etb"]),
        "planned_duration_days": int(payload["planned_duration_days"]),
        "elapsed_days": int(payload["elapsed_days"]),
        "progress_pct": float(payload["progress_pct"]),
        "material_cost_to_date_etb": float(payload["material_cost_to_date_etb"]),
        "labor_cost_to_date_etb": float(payload["labor_cost_to_date_etb"]),
        "equipment_cost_to_date_etb": float(payload["equipment_cost_to_date_etb"]),
        "other_cost_to_date_etb": float(payload["other_cost_to_date_etb"]),
        "actual_cost_to_date_etb": float(payload["actual_cost_to_date_etb"]),
        "schedule_variance_days": int(payload.get("schedule_variance_days", 0)),
    }

    df_in = pd.DataFrame([row])
    X = build_features(df_in)
    pred_ratio = float(np.clip(model.predict(X)[0], 0.70, 2.50))

    approved_budget = row["approved_budget_etb"]
    predicted_final_cost = round(pred_ratio * approved_budget, 2)
    predicted_variance = round(predicted_final_cost - approved_budget, 2)
    predicted_overrun_pct = round((predicted_variance / max(approved_budget, 1.0)) * 100.0, 2)

    earned_value = approved_budget * (max(row["progress_pct"], 0.5) / 100.0)
    cpi = round(earned_value / max(row["actual_cost_to_date_etb"], 1.0), 3)

    if predicted_overrun_pct >= 15.0:
        risk_level = "HIGH"
    elif predicted_overrun_pct >= 5.0:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"

    return {
        "approved_budget_etb": approved_budget,
        "predicted_final_cost_etb": predicted_final_cost,
        "predicted_variance_etb": predicted_variance,
        "predicted_overrun_pct": predicted_overrun_pct,
        "cost_performance_index_cpi": cpi,
        "overrun_risk_level": risk_level,
        "model_algorithm": artifact.get("algorithm", "HistGradientBoostingRegressor"),
    }


if __name__ == "__main__":
    if len(sys.argv) > 1:
        sample = json.loads(sys.argv[1])
    else:
        sample = {
            "project_type": "Residential buildings",
            "region": "Tigray",
            "city": "Mekelle",
            "snapshot_month": 5,
            "approved_budget_etb": 30851000,
            "planned_duration_days": 438,
            "elapsed_days": 350,
            "progress_pct": 60.9,
            "material_cost_to_date_etb": 15724646.21,
            "labor_cost_to_date_etb": 2981072.40,
            "equipment_cost_to_date_etb": 1620688.72,
            "other_cost_to_date_etb": 3680288.38,
            "actual_cost_to_date_etb": 24006695.72,
            "schedule_variance_days": 72,
        }
    print(json.dumps(predict_project_cost(sample), indent=2))
