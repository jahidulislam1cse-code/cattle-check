import json
import os
from http.server import HTTPServer
from threading import Thread
from unittest import TestCase
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from backend.ml.predict import handler
from api.predict import handler as vercel_handler


class PredictEndpointTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(("127.0.0.1", 0), handler)
        cls.thread = Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f"http://127.0.0.1:{cls.server.server_port}/api/predict"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def request(self, method="POST", authorization=None):
        headers = {"Authorization": authorization} if authorization else {}
        request = Request(self.url, data=b"{}" if method == "POST" else None, headers=headers, method=method)
        try:
            response = urlopen(request, timeout=2)
        except HTTPError as error:
            response = error
        return response.status, json.load(response)

    def test_requires_internal_token(self):
        with patch.dict(os.environ, {"ML_INTERNAL_TOKEN": "test-only-secret"}):
            self.assertEqual(self.request()[0], 401)
            self.assertEqual(self.request(authorization="Bearer wrong")[0], 401)

    def test_valid_token_reports_unavailable_without_diagnosis(self):
        with patch.dict(os.environ, {"ML_INTERNAL_TOKEN": "test-only-secret"}):
            status, payload = self.request(authorization="Bearer test-only-secret")
        self.assertEqual(status, 503)
        self.assertEqual(payload["status"], "unavailable")
        self.assertFalse(payload["diagnosis"])

    def test_vercel_entry_exports_backend_handler(self):
        self.assertIs(vercel_handler, handler)

    def test_get_is_not_allowed(self):
        self.assertEqual(self.request(method="GET")[0], 405)
