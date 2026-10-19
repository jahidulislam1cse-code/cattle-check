import json
import os
from http.server import HTTPServer
from threading import Thread
from unittest import TestCase
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from backend.ml.predict import handler
from ai.cloud.inference import ModelUnavailable
from api.predict import handler as vercel_handler


class PredictEndpointTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(("127.0.0.1", 0), vercel_handler)
        cls.thread = Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f"http://127.0.0.1:{cls.server.server_port}/api/predict"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def request(self, method="POST", authorization=None, row=None):
        headers = {"Authorization": authorization} if authorization else {}
        request = Request(self.url, data=json.dumps(row or {}).encode() if method == "POST" else None, headers=headers, method=method)
        try:
            response = urlopen(request, timeout=15)
        except HTTPError as error:
            response = error
        return response.status, json.load(response)

    def test_requires_internal_token(self):
        with patch.dict(os.environ, {"ML_INTERNAL_TOKEN": "test-only-secret"}):
            self.assertEqual(self.request()[0], 401)
            self.assertEqual(self.request(authorization="Bearer wrong")[0], 401)

    def test_valid_token_reports_unavailable_without_diagnosis(self):
        with patch.dict(os.environ, {"ML_INTERNAL_TOKEN": "test-only-secret"}), patch("backend.ml.predict.predict", side_effect=ModelUnavailable("Unavailable test runtime")):
            status, payload = self.request(authorization="Bearer test-only-secret")
        self.assertEqual(status, 503)
        self.assertEqual(payload["status"], "unavailable")
        self.assertFalse(payload["diagnosis"])

    def test_vercel_entry_inherits_backend_handler(self):
        self.assertTrue(issubclass(vercel_handler, handler))
        self.assertEqual(vercel_handler.__module__, "api.predict")

    def test_get_is_not_allowed(self):
        self.assertEqual(self.request(method="GET")[0], 405)

    def test_real_artifact_execution(self):
        row = dict(ambient_temp_c=30, humidity_pct=70, neck_surface_temp_c=35,
                   resting_min=30, walking_min=10, eating_min=10, rumination_proxy_min=10,
                   activity_change_pct=0, surface_temp_change_c=0)
        with patch.dict(os.environ, {"ML_INTERNAL_TOKEN": "test-only-secret"}):
            status, payload = self.request(authorization="Bearer test-only-secret", row=row)
        self.assertEqual(status, 200)
        self.assertIn(payload["pattern"], ["NORMAL", "HEAT_LOAD", "LOW_ACTIVITY", "RESTLESS"])
        self.assertAlmostEqual(sum(payload["scores"].values()), 1)
        self.assertFalse(payload["clinical_use"])

    def test_invalid_features_are_rejected(self):
        with patch.dict(os.environ, {"ML_INTERNAL_TOKEN": "test-only-secret"}):
            self.assertEqual(self.request(authorization="Bearer test-only-secret")[0], 422)
