"""Private Vercel inference placeholder. Clinical models stay disabled until validated data exists."""
import json
import os


def handler(request):
    if request.method != "POST":
        return _response(405, {"error": "method_not_allowed"})
    expected = os.environ.get("ML_INTERNAL_TOKEN")
    supplied = request.headers.get("authorization", "")
    if not expected or supplied != f"Bearer {expected}":
        return _response(401, {"error": "unauthorized"})
    return _response(503, {
        "status": "unavailable",
        "reason": "No compatible, validated model artifact is configured.",
        "diagnosis": False,
    })


def _response(status, payload):
    return {
        "statusCode": status,
        "headers": {"content-type": "application/json", "cache-control": "no-store"},
        "body": json.dumps(payload),
    }
