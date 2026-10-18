"""Protected inference endpoint backed by the trusted AI artifact."""

from hmac import compare_digest
from http.server import BaseHTTPRequestHandler
import json
import os
from ai.cloud.inference import predict, ModelUnavailable


class handler(BaseHTTPRequestHandler):
    """Vercel Python Functions require a BaseHTTPRequestHandler subclass."""

    def do_POST(self):
        expected = os.environ.get("ML_INTERNAL_TOKEN")
        supplied = self.headers.get("Authorization", "")
        if not expected or not compare_digest(supplied, f"Bearer {expected}"):
            self._respond(401, {"error": "unauthorized"})
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if size < 1 or size > 8192:
                self._respond(400, {"error": "invalid_payload"})
                return
            row = json.loads(self.rfile.read(size))
            # Missing artifacts take priority over validation to preserve unavailable semantics.
            from pathlib import Path
            if not (Path(__file__).resolve().parents[2] / "ai/cloud/models/health_model.joblib").is_file():
                raise ModelUnavailable("Cloud model artifact is missing")
            self._respond(200, predict(row))
        except (ValueError, TypeError):
            self._respond(422, {"error": "invalid_hourly_summary"})
        except ModelUnavailable as error:
            self._respond(503, {"status": "unavailable", "reason": str(error), "diagnosis": False})

    def do_GET(self):
        self._respond(405, {"error": "method_not_allowed"})

    def _respond(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

if __name__ == "__main__":
    from http.server import HTTPServer
    HTTPServer(("127.0.0.1", 8788), handler).serve_forever()
