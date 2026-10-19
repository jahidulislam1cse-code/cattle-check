"""Exercise the container's real ASGI entrypoint, authentication, and artifact."""
import json
import os
import socket
import time
from threading import Thread
from unittest import TestCase
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import uvicorn
from ai.cloud.app import app


class CloudServiceTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.environment = patch.dict(os.environ, {'ML_INTERNAL_TOKEN': 'container-test-only'})
        cls.environment.start()
        cls.socket = socket.socket()
        cls.socket.bind(('127.0.0.1', 0))
        cls.url = f'http://127.0.0.1:{cls.socket.getsockname()[1]}'
        cls.server = uvicorn.Server(uvicorn.Config(app, log_level='error'))
        cls.thread = Thread(target=cls.server.run, kwargs={'sockets': [cls.socket]}, daemon=True)
        cls.thread.start()
        for _ in range(300):
            if cls.server.started:
                return
            if not cls.thread.is_alive():
                break
            time.sleep(0.1)
        cls.server.should_exit = True
        cls.thread.join(timeout=5)
        cls.socket.close()
        cls.environment.stop()
        raise RuntimeError('ASGI model startup failed')

    @classmethod
    def tearDownClass(cls):
        cls.server.should_exit = True
        cls.thread.join(timeout=5)
        cls.socket.close()
        cls.environment.stop()

    def request(self, path='/api/predict', token=None, row=None):
        headers = {'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = f'Bearer {token}'
        data = json.dumps(row or {}).encode() if path == '/api/predict' else None
        try:
            response = urlopen(Request(self.url + path, data=data, headers=headers), timeout=20)
        except HTTPError as error:
            response = error
        with response:
            return response.status, json.load(response)

    def test_health_means_model_loaded(self):
        status, payload = self.request('/api/health')
        self.assertEqual(status, 200)
        self.assertTrue(payload['model_loaded'])
        self.assertFalse(payload['clinical_use'])

    def test_inference_requires_internal_token(self):
        self.assertEqual(self.request()[0], 401)
        self.assertEqual(self.request(token='wrong')[0], 401)

    def test_invalid_features_preserve_error_schema(self):
        status, payload = self.request(token='container-test-only')
        self.assertEqual(status, 422)
        self.assertEqual(payload, {'error': 'invalid_hourly_summary'})

    def test_real_inference_matches_shared_model(self):
        from ai.cloud.inference import predict
        row = dict(ambient_temp_c=30, humidity_pct=70, neck_surface_temp_c=35,
                   resting_min=30, walking_min=10, eating_min=10, rumination_proxy_min=10,
                   activity_change_pct=0, surface_temp_change_c=0)
        status, payload = self.request(token='container-test-only', row=row)
        self.assertEqual(status, 200)
        expected = predict(row)
        for name, value in expected.pop('scores').items():
            self.assertAlmostEqual(payload['scores'][name], value, places=12)
        self.assertEqual({k: v for k, v in payload.items() if k != 'scores'}, expected)
        self.assertAlmostEqual(sum(payload['scores'].values()), 1)
