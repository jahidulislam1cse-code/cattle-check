"""Vercel entry point; inference implementation lives in backend/ml."""
from backend.ml.predict import handler as BackendHandler


class handler(BackendHandler):
    """Explicit entrypoint for Vercel's static Python function discovery."""


__all__ = ["handler"]
