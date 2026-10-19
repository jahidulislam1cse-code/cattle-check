"""Optional standalone cloud inference service; dashboard also supports Vercel Python."""
from contextlib import asynccontextmanager
from hmac import compare_digest
import os
from fastapi import FastAPI, HTTPException, Header, Depends
from fastapi.responses import JSONResponse
try:
    from .inference import predict as infer, load_artifact, ModelUnavailable
except ImportError:
    from inference import predict as infer, load_artifact, ModelUnavailable

@asynccontextmanager
async def lifespan(app):
    # Fail startup if the trusted model cannot load in this runtime.
    load_artifact()
    yield

app = FastAPI(title='Cattle Check pattern inference', lifespan=lifespan)

def check_api_key(x_model_api_key: str | None = Header(default=None), authorization: str | None = Header(default=None)):
    secret = os.getenv('ML_INTERNAL_TOKEN') or os.getenv('MODEL_API_KEY')
    if not secret:
        raise HTTPException(503, 'Model authentication is not configured')
    supplied = x_model_api_key or ((authorization or '')[7:] if (authorization or '').startswith('Bearer ') else '')
    if not compare_digest(supplied, secret):
        raise HTTPException(401, detail='unauthorized')

@app.get('/api/health')
def status():
    try:
        artifact = load_artifact()
        return {'status': 'ok', 'model_present': True, 'model_loaded': True,
                'model_version': artifact.get('model_version'), 'clinical_use': False}
    except ModelUnavailable:
        return JSONResponse(status_code=503, content={'status': 'unavailable', 'clinical_use': False})

@app.post('/api/predict', dependencies=[Depends(check_api_key)])
def predict(row: dict):
    try:
        return infer(row)
    except (ValueError, TypeError):
        return JSONResponse(status_code=422, content={'error': 'invalid_hourly_summary'})
    except ModelUnavailable as error:
        return JSONResponse(status_code=503, content={'status': 'unavailable', 'reason': str(error), 'diagnosis': False})
