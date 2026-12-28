# BuildManage AI Delay Prediction — Deployment & Retraining Guide

## 1. Architecture Overview
- **Model Type:** Scikit-learn `Pipeline(SimpleImputer(strategy="median"), RandomForestRegressor)`
- **Target Variable:** `delay_days` (continuous non-negative days; `ON_SCHEDULE` when rounded days == `0`, `DELAYED` when `> 0`)
- **Dataset:** `Backend/services/ethiopian_construction_delay_dataset.csv` (100,000 rows, grouped by `project_id`, `is_delayed` excluded)
- **Saved Model Artifact:** `Backend/services/random_forest_delay_model.pkl`
- **Evaluation Reports & Plots:** `Backend/services/ai_artifacts/` (`delay_model_evaluation.json`, `delay_model_evaluation.md`, `actual_vs_predicted_delay.png`, `feature_importance.png`, `residual_errors.png`)
- **Inference Engine:** `Backend/services/ai_engine.py` (invoked by `Backend/services/aiService.js` via stdin/stdout JSON)
- **API Endpoint:** `GET /api/ai/delay-prediction/:projectId` (JWT-authenticated + role-authorized + project-scoped)

## 2. Environment Requirements
- **Node.js:** v20+ / v24+
- **Python:** 3.10+ on `PATH` (`python`)
- **Python Packages:** Install from `Backend/services/requirements.txt`:
  ```bash
  pip install -r Backend/services/requirements.txt
  ```

## 3. Verifying Model Loading in Deployment
Run this smoke check in the deployment container/host to confirm the `.pkl` bundle loads and predicts without retraining:
```bash
echo '{"action":"delay","data":{"projectId":"smoke-test","plannedCompletionDate":"2026-12-31","features":{"snapshot_stage":0.5,"planned_duration_days":180,"elapsed_ratio":0.5,"avg_task_progress":50,"spi":1.0,"overdue_task_ratio":0,"blocked_task_ratio":0,"behind_schedule_milestone_ratio":0,"attendance_rate":0.9,"total_downtime_hours":4,"open_incidents_count":0,"critical_high_incidents_count":0,"avg_material_delay_days":0,"pending_material_requests_count":0,"budget_utilization_ratio":0.5,"failed_inspection_ratio":0}}}' | python Backend/services/ai_engine.py
```

## 4. Retraining Procedure
1. Place the updated CSV at `Backend/services/dely.csv` (or update `RAW_CSV_PATH` in `Backend/services/train_delay_model.py`).
2. Run training (performs `GroupShuffleSplit` by `project_id`, 3-fold `GroupKFold` tuning on training data only, held-out test evaluation, and saves `random_forest_delay_model.pkl`):
   ```bash
   python Backend/services/train_delay_model.py
   ```
3. Restart the Node.js backend if needed and verify `GET /api/ai/delay-prediction/:projectId`.
