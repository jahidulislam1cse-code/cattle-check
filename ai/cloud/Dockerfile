# syntax=docker/dockerfile:1
FROM python:3.12-slim-bookworm AS dependencies
WORKDIR /build
COPY requirements.txt ./
RUN python -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir --only-binary=:all: -r requirements.txt \
    && /opt/venv/bin/pip check

FROM python:3.12-slim-bookworm AS runtime
ENV PATH=/opt/venv/bin:$PATH PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
WORKDIR /app
RUN groupadd --gid 10001 cattle && useradd --uid 10001 --gid cattle --no-create-home cattle
COPY --from=dependencies /opt/venv /opt/venv
COPY --chown=cattle:cattle ai/cloud ./ai/cloud
USER cattle
EXPOSE 8788
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD python -c 'import urllib.request; urllib.request.urlopen("http://127.0.0.1:8788/api/health", timeout=4)'
CMD ["uvicorn", "ai.cloud.app:app", "--host", "0.0.0.0", "--port", "8788", "--no-access-log"]
