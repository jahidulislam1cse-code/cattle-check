# Installed cloud model

`health_model.joblib` is the trained 36,000-row synthetic Random Forest export. `metadata.json` records its feature/class contract, held-out simulated-cow metrics and package versions. No clinical or real-cattle validation is claimed.

Replace the trusted artifact, metadata and `../requirements.txt` together; update `ML_MODEL_VERSION` and redeploy. See `../../../docs/cloud-pipeline.md` for training and replacement commands.
