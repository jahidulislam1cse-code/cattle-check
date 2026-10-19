# Cattle Check AI

Training and inference sources for 15-feature, 50 Hz behavior classification and nine-feature hourly cloud pattern analysis. Supplied training data generators and the installed firmware model use synthetic data. They are not clinically validated. **A trained cloud artifact is installed** in `cloud/models/`. It was trained on 36,000 synthetic scenarios with disjoint simulated-cow holdout (macro F1 0.8504). See [the cloud pipeline guide](../docs/cloud-pipeline.md) for actual commands, secure seeding, replacement instructions and verification limits. Missing coverage still returns unavailable.

## Train or replace models

Use `CattleCheck_AI_v3_1_Colab_1M.ipynb` in Colab, or from this directory:

```sh
python -m pip install -r requirements.txt
python generate_v3.py --edge-windows 1000000 --health-rows 1000000 --stress-rows 20000 --cows 240
python train_v3.py --threads 2
python verify_v3.py
```

Full training is expensive; smaller counts are useful for pipeline checks, not evidence of cattle accuracy. Preserve `DATASET_SCHEMA.md` and `feature_engine.py` when changing training features.

Paste the **trusted** new `health_model.joblib` into `ai/cloud/models/` and the generated deployment requirements into `ai/cloud/requirements.txt`. Joblib artifacts execute Python when loaded: install only artifacts from your own trusted training run. The artifact must contain `model`, the exact nine `features` in `cloud/inference.py`, ordered `class_names` matching numeric `model.classes_`, `data_origin` (`SYNTHETIC` or `REAL`) and `model_version`. Restart/redeploy after replacement. Install requirements from that training run; package versions must match training. The pinned runtime matches the installed Random Forest; boosting winners require their generated library requirement. Use a new model_version and update ML_MODEL_VERSION for every replacement.

Paste matching `edge/generated/model.h` and `edge/BehaviorFeatures.h` into `firmware/CattleCheck/`. Do not replace dashboard integration code with older exported API examples. Read [firmware instructions](../firmware/CattleCheck/README.md).

## Dashboard inference

For the cloud-only training command `python ai/train_cloud.py`, install `ai/requirements-cloud-training.txt` from the repository root.

`backend/ml/predict.py` and the optional FastAPI service share `cloud/inference.py`. Vercel loads `api/predict.py`, installs root `requirements.txt` (direct pinned packages, identical to cloud requirements), and bundles the model. Configure `ML_INTERNAL_TOKEN` and `ML_PREDICT_URL=https://your-domain/api/predict` on the backend. The browser never receives the secret. Locally export `ML_INTERNAL_TOKEN` and run `python -m backend.ml.predict` on port 8788; use `ML_PREDICT_URL=http://127.0.0.1:8788/api/predict` in the Bun backend environment.

The dashboard's Monitoring page calls the member-authorized `POST /api/v1/device/evaluate/:cowId`. Assigned-cow permissions apply. The backend reads the two preceding complete UTC hours after a five-minute grace period, accepts provenance-tagged isolated synthetic records, excludes legacy untagged demo and unclocked readings, and sums the firmware's actual classified five-second windows. Each hour needs 59–60 observed minutes, complete temperature/humidity/motion inputs, consistent device/model identity, and non-overlapping intervals. No missing window is expanded to fill an hour. Activity change compares mean dynamic acceleration RMS with the preceding hour; surface temperature change compares mean neck surface temperatures. Zero activity baseline, missing data, invalid feature bounds, model/runtime failure and absent artifacts return unavailable. Predictions are explicit unvalidated patterns with provenance, never diagnoses or automatic health alerts.

Optional standalone hosting: `python -m uvicorn ai.cloud.app:app`. Set `ML_INTERNAL_TOKEN` (`MODEL_API_KEY` remains a legacy fallback); clients use `x-model-api-key` (or matching `Authorization: Bearer ...` for the dashboard). `/api/health` reports whether the artifact loaded with the expected features/classes; it does not establish clinical readiness. Startup fails if the artifact cannot load.

## Retained files

- `generate_v3.py`, `train_v3.py`, `verify_v3.py`, notebook: training and parity checks.
- `feature_engine.py`, `edge/BehaviorFeatures.h`, `DATASET_SCHEMA.md`: feature contracts.
- `cloud/app.py`, `cloud/inference.py`, `cloud/requirements.txt`: inference runtime.
- `cloud/models/`: replacement artifact destination.

Generated data, logs, benchmark outputs and intermediate model exports are ignored. The redundant standalone Arduino example was removed; the actual firmware includes behavior inference and feature logging.
