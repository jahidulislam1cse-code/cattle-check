"""Optional standalone cloud inference service; dashboard also supports Vercel Python."""
from hmac import compare_digest
import os
from fastapi import FastAPI, HTTPException, Header, Depends
try:
    from .inference import predict as infer, ModelUnavailable
except ImportError:
    from inference import predict as infer, ModelUnavailable

app = FastAPI(title='Cattle Check pattern inference')

def check_api_key(x_model_api_key: str | None = Header(default=None), authorization: str | None = Header(default=None)):
    secret = os.getenv('MODEL_API_KEY')
    if not secret:
        raise HTTPException(503, 'Model authentication is not configured')
    supplied = x_model_api_key or ((authorization or '')[7:] if (authorization or '').startswith('Bearer ') else '')
    if not compare_digest(supplied, secret):
        raise HTTPException(401, 'Invalid or missing API key')

@app.get('/api/health')
def status():
    from pathlib import Path
    return {'status': 'ok', 'model_present': (Path(__file__).parent / 'models/health_model.joblib').is_file(), 'clinical_use': False}

@app.post('/api/predict', dependencies=[Depends(check_api_key)])
def predict(row: dict):
    try:
        return infer(row)
    except ValueError as error:
        raise HTTPException(422, str(error))
    except ModelUnavailable as error:
        raise HTTPException(503, str(error))
