"""Vercel entry point; inference implementation lives in backend/ml."""
from backend.ml.predict import handler

__all__ = ["handler"]
