"""Protected inference endpoint; no clinical model is enabled yet."""

from hmac import compare_digest
from http.server import BaseHTTPRequestHandler
import json
import os


class handler(BaseHTTPRequestHandler):
    """Vercel Python Functions require a BaseHTTPRequestHandler subclass."""

    def do_POST(self):
        expected = os.environ.get("ML_INTERNAL_TOKEN")
        supplied = self.headers.get("Authorization", "")
        if not expected or not compare_digest(supplied, f"Bearer {expected}"):
            self._respond(401, {"error": "unauthorized"})
            return
        self._respond(503, {
            "status": "unavailable",
            "reason": "No compatible, validated model artifact is configured.",
            "diagnosis": False,
        })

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
