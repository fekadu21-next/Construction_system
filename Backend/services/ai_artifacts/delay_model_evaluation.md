# Random Forest Delay Prediction — Evaluation Report

- **Trained At:** 2026-12-24T06:39:39.241135+00:00
- **Dataset:** 100,000 rows (Train: 80,000, Held-out Test: 20,000, 0 project overlap)
- **Model Config:** `{'n_estimators': 250, 'max_depth': 24, 'min_samples_split': 4, 'min_samples_leaf': 2, 'random_state': 42, 'n_jobs': -1}`

## Held-Out Test Metrics
- **MAE:** 2.9075 days
- **MSE:** 16.9294
- **RMSE:** 4.1145 days
- **R² Score:** 0.995

## Top Feature Importances
- `attendance_rate`: 0.3523
- `spi`: 0.3228
- `total_downtime_hours`: 0.0635
- `blocked_task_ratio`: 0.0611
- `failed_inspection_ratio`: 0.0539
- `planned_duration_days`: 0.0498
- `avg_material_delay_days`: 0.0398
- `overdue_task_ratio`: 0.0356
- `behind_schedule_milestone_ratio`: 0.0125
- `elapsed_ratio`: 0.0062
