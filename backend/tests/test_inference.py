from unittest import TestCase
from ai.cloud.inference import validate, predict, ModelUnavailable

class HourSummaryTests(TestCase):
    def row(self):
        return dict(ambient_temp_c=30, humidity_pct=70, neck_surface_temp_c=35,
                    resting_min=30, walking_min=10, eating_min=10, rumination_proxy_min=10,
                    activity_change_pct=0, surface_temp_change_c=0)

    def test_missing_model_does_not_fabricate_predictions(self):
        from pathlib import Path
        if (Path('ai/cloud/models/health_model.joblib')).exists():
            self.skipTest('A trained model has been installed')
        with self.assertRaises(ModelUnavailable):
            predict(self.row())

    def test_schema_and_observed_duration_validation(self):
        validate(self.row())
        for changes in ({'humidity_pct': 101}, {'resting_min': 0}, {'activity_change_pct': float('nan')}, {'walking_min': True}, {'extra': 0}):
            with self.assertRaises(ValueError):
                validate({**self.row(), **changes})
