# syntax=docker/dockerfile:1.7
# Base images are pinned by digest: bump tag and digest together.
ARG PYTHON_IMAGE=python:3.15-slim@sha256:614f36057c9e5cc2d5e0f537d9e6986170e27bc010d05aefe969ab3e11da9f5f
ARG NODE_IMAGE=node:26-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5

FROM ${NODE_IMAGE} AS web
WORKDIR /app/codes/frontend
COPY codes/frontend/package.json codes/frontend/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts --no-audit --no-fund
COPY codes/backend/resources/lang/ /app/codes/backend/resources/lang/
COPY codes/frontend/ ./
RUN npm run build

FROM ${PYTHON_IMAGE} AS deps
COPY codes/backend/requirements.txt /tmp/requirements.txt
RUN --mount=type=cache,target=/root/.cache/pip python -m venv --without-pip /opt/venv \
 && pip --disable-pip-version-check --python /opt/venv/bin/python install --require-hashes --only-binary :all: -r /tmp/requirements.txt

FROM ${PYTHON_IMAGE} AS runtime
ENV PYTHONUTF8=1 PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PATH=/opt/venv/bin:$PATH
# git reads the learners' public repos: copies only, nothing in them is checked out or run.
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/* \
 && install -d -o 10001 -g 10001 /data/activity
ENV ACTIVITY_DIR=/data/activity LOG_FILE=/data/activity/logs/site.log
WORKDIR /app
COPY --from=deps /opt/venv /opt/venv
COPY ARCHITECTURE.md README.md SECURITY.md SUBMISSION-FORMAT.md ./
COPY scripts/ scripts/
COPY codes/backend/ codes/backend/
COPY --from=web /app/codes/frontend/dist codes/frontend/dist
# Mounted at run time, so the image itself holds no learner data.
RUN mkdir config modules starter \
 && python -m compileall -q scripts codes/backend /opt/venv
USER 10001:10001
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["python", "-c", "import urllib.request as web; web.urlopen('http://127.0.0.1:8000/api/health/ready', timeout=2)"]
CMD ["python", "codes/backend/main.py"]
