"""Reproducible cloud-only training; no edge or boosting dependencies."""
import argparse
import hashlib
import json
import platform
import tempfile
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
import sklearn
import scipy
import threadpoolctl
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, confusion_matrix, f1_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import LabelEncoder
from generate_v3 import generate_health
from feature_engine import HEALTH_FEATURES


def train(rows=36000, version="cloud-synthetic-1"):
    root = Path(__file__).resolve().parent
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / 'health.csv'
        generate_health(path, rows, 240, 20261019)
        frame = pd.read_csv(path)
        encoder = LabelEncoder().fit(frame.pattern_label)
        features = frame[HEALTH_FEATURES].to_numpy(dtype=np.float32)
        labels = encoder.transform(frame.pattern_label)
        train, test = next(GroupShuffleSplit(n_splits=1, test_size=.2, random_state=20261019).split(features, labels, frame.cow_id))
        model = RandomForestClassifier(n_estimators=48, max_depth=12, min_samples_leaf=12, max_features=.9, n_jobs=2, random_state=20261019)
        model.fit(features[train], labels[train])
        predicted = model.predict(features[test])
        artifact = dict(model=model, features=HEALTH_FEATURES, class_names=list(encoder.classes_), data_origin='SYNTHETIC', model_version=version)
        dest = root / 'cloud/models'
        dest.mkdir(parents=True, exist_ok=True)
        joblib.dump(artifact, dest / 'health_model.joblib', compress=3)
        report = dict(model_version=version, data_origin='SYNTHETIC', clinical_use=False,
                      seed=20261019, algorithm='RandomForestClassifier', rows=rows, train_rows=len(train), test_rows=len(test),
                      split='held-out simulated cow identities; no cow overlap',
                      features=HEALTH_FEATURES, class_names=list(encoder.classes_),
                      test_macro_f1=f1_score(labels[test], predicted, average='macro'),
                      classification_report=classification_report(labels[test], predicted, target_names=encoder.classes_, output_dict=True),
                      confusion_matrix=confusion_matrix(labels[test], predicted).tolist(),
                      artifact_sha256=hashlib.sha256((dest / 'health_model.joblib').read_bytes()).hexdigest(),
                      python=platform.python_version(), sklearn=sklearn.__version__, scipy=scipy.__version__, threadpoolctl=threadpoolctl.__version__, numpy=np.__version__, joblib=joblib.__version__,
                      notice='Generated scenarios only; no evidence of real cattle accuracy or clinical validity.')
        (dest / 'metadata.json').write_text(json.dumps(report, indent=2) + '\n')
        print(json.dumps({k: report[k] for k in ['model_version','rows','train_rows','test_rows','test_macro_f1']}))

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--rows', type=int, default=36000)
    parser.add_argument("--version", default="cloud-synthetic-1")
    args = parser.parse_args()
    train(args.rows, args.version)
