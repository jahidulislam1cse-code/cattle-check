# Cattle Check v3: synthetic training dataset contract

**Provenance:** 100% algorithmically generated examples. No physical cattle data, no biological calibration, no clinical ground truth. Every record includes a `data_origin` disclaimer and simulation-family identifier.

## Dataset A: Motion behavior (50-Hz window summaries)

`data/synthetic_motion_features_v3.csv` — **1 row = 1 simulated 5-second window of 250 × 3 accelerometer measurements**. The raw 250 samples are generated transiently then discarded. At 1 million training rows the script procedurally generates **250 million time steps**, but stores only the 15 features. The CSV is NOT 250 million independent labeled examples.

Columns: `window_id`, `cow_id`, `label`, 15 feature columns below, `data_origin`, `generator_family`.

| Input column | Meaning |
|---|---|
| `mag_mean_g` | Mean Euclidean norm of XYZ acceleration, g |
| `mag_std_g` | Population standard deviation of magnitude |
| `mag_min_g`, `mag_max_g` | Minimum and maximum acceleration magnitude |
| `mag_diff_mean_g` | Mean absolute step-to-step magnitude difference |
| `mag_dyn_rms_g` | RMS magnitude deviation from 1 g (not gravity-corrected) |
| `ax_std_g`, `ay_std_g`, `az_std_g` | Population standard deviation per acceleration axis |
| `jerk_rms_g` | RMS 3D acceleration difference per 20-ms interval, in g per sample (not g/s) |
| `jerk_spike_fraction` | Fraction of intervals with 3D difference > 0.16 g |
| `mag_acf_lag16`, `mag_acf_lag33`, `mag_acf_lag50` | Normalized magnitude autocorrelation at sample lags 16/33/50 |
| `mag_sign_changes` | Fraction of sign changes around the window-average magnitude |

`label`: `RESTING`, `WALKING`, `EATING`, `RUMINATING` (all **simulated candidate classes**, not measured cow behaviors). `cow_id`: fictional animal ID used only for grouped train/test separation; never model input. `generator_family`: `BASE` or `SHIFT`.

## Dataset B: Cloud hourly health-pattern summaries

`data/synthetic_health_v3.csv` — **1 row = 1 simulated hourly scenario summary**. No disease diagnoses.

| Input column | Unit or meaning |
|---|---|
| `ambient_temp_c` | Simulated ambient temperature, °C |
| `humidity_pct` | Simulated relative humidity, % |
| `neck_surface_temp_c` | Simulated collar-region **surface** temperature, °C; **not core temperature** |
| `resting_min`, `walking_min`, `eating_min`, `rumination_proxy_min` | Hourly simulated behavior-minute summaries that total 60 minutes |
| `activity_change_pct` | Simulated activity variation from fictional baseline, percent |
| `surface_temp_change_c` | Simulated change relative to fictional baseline, °C |

`pattern_label` is one of `NORMAL`, `HEAT_LOAD`, `LOW_ACTIVITY`, `RESTLESS`. These are design labels for synthetic demonstration patterns, not verified disease diagnoses. Output is a demo pattern category, not a veterinary recommendation.

## Evaluation files

- `data/synthetic_motion_shift_v3.csv`: independently parameterized motion simulation used ONLY for stress evaluation.
- `data/synthetic_health_shift_v3.csv`: alternative environment and corrupted behavior-duration generator used ONLY for stress evaluation.
- `edge/generated/metrics.json`: grouped held-out simulated-cow metric, baseline-vs-temporal models, separate stress results.
- `cloud/generated/metrics.json`: grouped held-out simulated-cow metric, corrupted-sensor and shifted-generator metrics.

**Important:** The shifted generator is still synthetic. Higher or lower scores are properties of the two invented simulators, not estimates of performance in a real barn.
