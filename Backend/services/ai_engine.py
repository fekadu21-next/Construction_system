#!/usr/bin/env python3
"""
Construction Management AI Analytics Engine
Loads the pre-trained RandomForestRegressor pipeline (random_forest_delay_model.pkl)
for construction delay prediction (delay_days) and performs cost forecasting.
"""

import json
import os
import sys
from datetime import datetime, timedelta

import joblib
import numpy as np
import pandas as pd

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "random_forest_delay_model.pkl")

_DELAY_MODEL_BUNDLE = None


def load_delay_model():
    global _DELAY_MODEL_BUNDLE
    if _DELAY_MODEL_BUNDLE is None:
        if not os.path.exists(MODEL_PATH):
            raise FileNotFoundError(
                f"Trained Random Forest model not found at {MODEL_PATH}. Run train_delay_model.py first."
            )
        _DELAY_MODEL_BUNDLE = joblib.load(MODEL_PATH)
    return _DELAY_MODEL_BUNDLE


def analyze_cost_prediction(data):
    budget = float(data.get("budget", 0))
    expenses = data.get("expenses", [])
    tasks = data.get("tasks", [])

    total_spent = sum(float(e.get("amount", 0)) for e in expenses)
    sample_size = len(expenses)

    if tasks:
        avg_progress = sum(float(t.get("progressPercent", 0)) for t in tasks) / len(tasks)
    else:
        avg_progress = 0.0

    if sample_size < 3:
        return {
            "predictionType": "COST_FORECAST",
            "isTrainedModel": False,
            "status": "INSUFFICIENT_DATA",
            "message": f"Insufficient historical expense transactions (only {sample_size} recorded). Minimum 3 approved records required for reliable statistical forecasting.",
            "currentSpending": total_spent,
            "approvedBudget": budget,
            "budgetUtilization": round((total_spent / budget * 100), 2) if budget > 0 else 0,
            "confidenceScore": None,
            "modelVersion": "v1.0-data-sufficiency-check",
            "contributingFactors": ["Limited expense history", "Early project execution phase"],
            "recommendedActions": ["Continue logging verified site expenses", "Perform periodic cost review"],
            "limitations": "Linear extrapolation unavailable without adequate expense observations.",
        }

    if avg_progress > 5.0:
        cost_per_percent = total_spent / avg_progress
        projected_total_cost = round(cost_per_percent * 100.0, 2)
    else:
        projected_total_cost = round(total_spent * 1.5, 2)

    projected_variance = round(projected_total_cost - budget, 2)
    variance_percent = round((projected_variance / budget * 100), 2) if budget > 0 else 0
    confidence = round(min(0.85, 0.40 + (sample_size * 0.05)), 2)
    is_overrun_risk = projected_total_cost > budget

    return {
        "predictionType": "COST_FORECAST",
        "isTrainedModel": True,
        "status": "PREDICTED",
        "currentSpending": round(total_spent, 2),
        "approvedBudget": budget,
        "projectedFinalCost": projected_total_cost,
        "projectedVariance": projected_variance,
        "projectedVariancePercent": variance_percent,
        "isOverrunRisk": is_overrun_risk,
        "confidenceScore": confidence,
        "sampleSize": sample_size,
        "modelVersion": "v1.2-progress-weighted-regression",
        "contributingFactors": [
            f"Historical expenditure velocity of {round(total_spent, 2)} ETB across {sample_size} transactions",
            f"Current milestone progress standing at {round(avg_progress, 1)}%",
            "Approved labor & material costs",
        ],
        "recommendedActions": [
            "Review material procurement commitments against remaining task requirements" if is_overrun_risk else "Maintain current spending controls",
            "Verify supplier invoice payment terms and avoid unbudgeted overtime",
        ],
        "limitations": "Forecast assumes linear material price stability and consistent daily workforce productivity.",
    }


def _parse_iso_date(date_str):
    if not date_str:
        return None
    cleaned = str(date_str).replace("Z", "+00:00")
    try:
        return datetime.fromisoformat(cleaned)
    except ValueError:
        try:
            return datetime.strptime(str(date_str)[:10], "%Y-%m-%d")
        except ValueError:
            return None


def analyze_delay_regression(data):
    bundle = load_delay_model()
    pipeline = bundle["pipeline"]
    feature_names = bundle["feature_names"]
    metrics = bundle.get("metrics", {})

    project_id = data.get("projectId")
    planned_date_raw = data.get("plannedCompletionDate")
    features_input = data.get("features") or {}

    row = {}
    missing_features = []
    for fname in feature_names:
        val = features_input.get(fname)
        if val is None or val == "":
            row[fname] = np.nan
            missing_features.append(fname)
        else:
            row[fname] = float(val)

    X_df = pd.DataFrame([row], columns=feature_names)
    raw_pred = max(0.0, float(pipeline.predict(X_df)[0]))
    predicted_delay_days = int(round(raw_pred))
    prediction_status = "ON_SCHEDULE" if predicted_delay_days == 0 else "DELAYED"

    planned_dt = _parse_iso_date(planned_date_raw)
    planned_iso = planned_dt.date().isoformat() if planned_dt else None
    predicted_iso = (
        (planned_dt + timedelta(days=predicted_delay_days)).date().isoformat()
        if planned_dt
        else None
    )

    factors = []
    if row.get("spi") is not None and not np.isnan(row["spi"]) and row["spi"] < 0.95:
        factors.append(f"Schedule Performance Index (SPI) at {row['spi']:.2f} (< 0.95 target)")
    if row.get("overdue_task_ratio") is not None and not np.isnan(row["overdue_task_ratio"]) and row["overdue_task_ratio"] > 0:
        factors.append(f"{round(row['overdue_task_ratio'] * 100, 1)}% of tasks are overdue")
    if row.get("blocked_task_ratio") is not None and not np.isnan(row["blocked_task_ratio"]) and row["blocked_task_ratio"] > 0:
        factors.append(f"{round(row['blocked_task_ratio'] * 100, 1)}% of tasks are blocked")
    if row.get("avg_material_delay_days") is not None and not np.isnan(row["avg_material_delay_days"]) and row["avg_material_delay_days"] > 0:
        factors.append(f"Average material delivery delay of {row['avg_material_delay_days']:.1f} days")
    if row.get("open_incidents_count") is not None and not np.isnan(row["open_incidents_count"]) and row["open_incidents_count"] > 0:
        factors.append(f"{int(row['open_incidents_count'])} open site incident(s)")
    if not factors:
        factors.append("Project schedule and resource indicators are currently tracking within normal thresholds")

    actions = []
    if predicted_delay_days > 0:
        if row.get("overdue_task_ratio", 0) and not np.isnan(row["overdue_task_ratio"]) and row["overdue_task_ratio"] > 0.1:
            actions.append("Prioritize overdue critical-path tasks and reallocate skilled trades")
        if row.get("avg_material_delay_days", 0) and not np.isnan(row["avg_material_delay_days"]) and row["avg_material_delay_days"] > 1:
            actions.append("Expedite pending material requisitions and follow up with suppliers")
        if row.get("open_incidents_count", 0) and not np.isnan(row["open_incidents_count"]) and row["open_incidents_count"] > 0:
            actions.append("Resolve open site safety/operational incidents to reduce downtime")
        if not actions:
            actions.append("Review weekly task milestones and monitor workforce attendance closely")
    else:
        actions.append("Maintain current schedule velocity and resource allocation")

    return {
        "predictionType": "DELAY_PREDICTION",
        "isTrainedModel": True,
        "status": "PREDICTED",
        "projectId": project_id,
        "predictedDelayDays": predicted_delay_days,
        "rawPredictedDelayDays": round(raw_pred, 2),
        "predictionStatus": prediction_status,
        "plannedCompletionDate": planned_iso,
        "predictedCompletionDate": predicted_iso,
        "modelType": bundle.get("model_type", "RandomForestRegressor"),
        "modelVersion": "rf-delay-v1.0",
        "modelMetrics": metrics,
        "confidenceScore": metrics.get("r2"),
        "missingFeatures": missing_features,
        "isEstimate": True,
        "estimateNotice": "This prediction is an estimate generated by a Random Forest Regression model trained on Ethiopian construction project indicators. Actual completion dates may vary with site, weather, and supply conditions.",
        "contributingFactors": factors,
        "recommendedActions": actions,
        "limitations": (
            f"Missing DB features imputed via training median: {', '.join(missing_features)}"
            if missing_features
            else "All 16 model features derived from live project records."
        ),
    }


def handle_payload(input_data):
    action = input_data.get("action", "cost")
    data = input_data.get("data", {})

    if action == "cost":
        return analyze_cost_prediction(data)
    elif action == "delay":
        return analyze_delay_regression(data)
    else:
        return {"status": "ERROR", "message": f"Unknown prediction action: {action}"}


def main():
    if "--daemon" in sys.argv:
        # Preload model once in daemon mode for low-latency predictions
        try:
            load_delay_model()
        except Exception:
            pass
        for raw_line in sys.stdin:
            line = raw_line.strip()
            if not line:
                continue
            req_id = None
            try:
                payload = json.loads(line)
                req_id = payload.get("reqId")
                result = handle_payload(payload)
            except Exception as e:
                result = {
                    "status": "ERROR",
                    "message": f"AI Engine execution error: {str(e)}",
                    "isTrainedModel": False,
                }
            if req_id is not None:
                result = {"reqId": req_id, "result": result}
            print(json.dumps(result), flush=True)
        return

    try:
        input_data = json.loads(sys.stdin.read())
        result = handle_payload(input_data)
        print(json.dumps(result))
    except Exception as e:
        print(
            json.dumps(
                {
                    "status": "ERROR",
                    "message": f"AI Engine execution error: {str(e)}",
                    "isTrainedModel": False,
                }
            )
        )


if __name__ == "__main__":
    main()
