"""Trusted local artifact inference. No generated readings or fallback predictions."""
from pathlib import Path
import math

FEATURES = ['ambient_temp_c', 'humidity_pct', 'neck_surface_temp_c', 'resting_min',
            'walking_min', 'eating_min', 'rumination_proxy_min', 'activity_change_pct',
            'surface_temp_change_c']
LIMITS = [(-20, 70), (0, 100), (0, 60), (0, 60), (0, 60), (0, 60), (0, 60), (-100, 300), (-15, 15)]

class ModelUnavailable(Exception):
    pass

def validate(row):
    if not isinstance(row, dict) or set(row) != set(FEATURES):
        raise ValueError('Expected the nine hourly summary features')
    for name, (low, high) in zip(FEATURES, LIMITS):
        value = row[name]
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or not low <= value <= high:
            raise ValueError(f'Invalid feature: {name}')
    if abs(sum(row[k] for k in FEATURES[3:7]) - 60) > 1:
        raise ValueError('Observed behavior minutes must total approximately 60')
    return row

_cached = None

def load_artifact():
    global _cached
    path = Path(__file__).parent / 'models/health_model.joblib'
    if not path.is_file():
        raise ModelUnavailable('Cloud model artifact is missing')
    try:
        import joblib
        key = (path.stat().st_mtime_ns, path.stat().st_size)
        if _cached is None or _cached[0] != key:
            artifact = joblib.load(path)  # Only install artifacts from your trusted training run.
            if artifact['features'] != FEATURES or artifact['data_origin'] not in ('SYNTHETIC', 'REAL'):
                raise ValueError('Incompatible artifact metadata')
            _cached = (key, artifact)
        artifact = _cached[1]
        names = artifact['class_names']
        if len(names) != 4 or set(names) != {'NORMAL', 'HEAT_LOAD', 'LOW_ACTIVITY', 'RESTLESS'}:
            raise ValueError('Incompatible health pattern classes')
        return artifact
    except Exception as error:
        raise ModelUnavailable('Model artifact or its runtime is incompatible') from error


def predict(row):
    validate(row)
    artifact = load_artifact()
    try:
        import numpy as np
        names = artifact['class_names']
        model = artifact['model']
        values = model.predict_proba(np.array([[row[k] for k in FEATURES]], dtype=np.float32))[0]
        classes = list(model.classes_)
        if classes != list(range(len(names))) or len(values) != len(names):
            raise ValueError('Incompatible model class order')
        scores = [float(v) for v in values]
        if not all(math.isfinite(v) and 0 <= v <= 1 for v in scores) or abs(sum(scores) - 1) > 0.01:
            raise ValueError('Invalid model probabilities')
        return {'pattern': str(names[max(range(len(scores)), key=scores.__getitem__)]),
                'scores': dict(zip(map(str, names), scores)),
                'data_origin': artifact['data_origin'], 'model_version': artifact.get('model_version'),
                'clinical_use': False, 'diagnosis': False,
                'notice': 'Unvalidated pattern classification; not a veterinary diagnosis.'}
    except Exception as error:
        raise ModelUnavailable('Model artifact or its runtime is incompatible') from error
